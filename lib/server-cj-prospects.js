import { createDecipheriv } from 'node:crypto';

function decrypt(value) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Stored CJ credentials have an unsupported format.');
  const raw = Buffer.from(process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY || '', 'base64');
  if (raw.length !== 32) throw new Error('CJ credential encryption is not configured.');
  const decipher = createDecipheriv('aes-256-gcm', raw, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}

function xmlValue(block, tag) {
  const match = block.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>', 'i'));
  if (!match) return '';
  return match[1].replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
}
function numericEpc(value) {
  const match = String(value || '').replace(/,/g, '').match(/[-+]?(?:\\d+\\.?\\d*|\\.\\d+)/);
  return match ? Number(match[0]) : null;
}
function scoreProspect(item) {
  const reasons = [];
  let score = 0;
  if (item.account_status.toLowerCase() === 'active') { score += 20; reasons.push('active programme'); }
  if (item.program_url) { score += 15; reasons.push('programme page available'); }
  if (item.category.length) { score += 10; reasons.push('category supplied'); }
  if (item.three_month_epc !== null && item.three_month_epc > 0) {
    score += Math.min(55, Math.round(Math.log10(item.three_month_epc + 1) * 25));
    reasons.push('positive 3-month EPC');
  }
  return { priority_score: Math.max(0, Math.min(100, score)), priority_reason: reasons.join('; ') || 'limited CJ programme data' };
}

export async function discoverCjAdvertiserProspects(db) {
  const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
    .select('id').eq('network_key', 'cj').maybeSingle();
  if (accountError) throw accountError;
  if (!account) return { status: 'not_configured', message: 'CJ network account is missing.', saved_count: 0 };

  const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
    .select('encrypted_payload,connection_status').eq('network_account_id', account.id).maybeSingle();
  if (savedError) throw savedError;
  if (!saved?.encrypted_payload || saved.connection_status !== 'connected') {
    return { status: 'not_connected', message: 'CJ API credentials are not connected; advertiser discovery was skipped.', saved_count: 0 };
  }

  const credentials = decrypt(saved.encrypted_payload);
  const pat = String(credentials.api_token || '').trim();
  const cid = String(credentials.company_id || '').trim();
  if (!pat || !/^\\d+$/.test(cid)) throw new Error('CJ PAT or Publisher Company ID is missing or invalid.');

  const { data: cursorRow, error: cursorError } = await db.from('site_settings')
    .select('value').eq('key', 'cj_prospect_discovery').maybeSingle();
  if (cursorError) throw cursorError;
  const firstPage = Math.max(1, Number(cursorRow?.value?.next_page || 1));
  const pages = Array.from({ length: 5 }, (_, index) => firstPage + index);
  const responses = await Promise.all(pages.map(async page => {
    const url = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    url.searchParams.set('requestor-cid', cid);
    url.searchParams.set('advertiser-ids', 'notjoined');
    url.searchParams.set('page-number', String(page));
    url.searchParams.set('records-per-page', '100');
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer ' + pat, Accept: 'application/xml' },
      signal: AbortSignal.timeout(20000), cache: 'no-store'
    });
    const xml = await response.text();
    if (!response.ok) throw new Error('CJ Advertiser Lookup returned HTTP ' + response.status + ' on page ' + page + '.');
    const totalMatch = xml.match(/<advertisers\\b[^>]*total-matched="(\\d+)"/i);
    const totalMatched = totalMatch ? Number(totalMatch[1]) : 0;
    const advertisers = [...xml.matchAll(/<advertiser>([\\s\\S]*?)<\\/advertiser>/gi)].map(match => {
      const block = match[1];
      const categoryBlock = block.match(/<primary-category>([\\s\\S]*?)<\\/primary-category>/i)?.[1] || '';
      const category = [...categoryBlock.matchAll(/<child>([\\s\\S]*?)<\\/child>/gi)].map(x => xmlValue(x[0], 'child')).filter(Boolean);
      const item = {
        advertiser_id: xmlValue(block, 'advertiser-id'),
        advertiser_name: xmlValue(block, 'advertiser-name'),
        program_url: xmlValue(block, 'program-url'),
        account_status: xmlValue(block, 'account-status'),
        relationship_status: xmlValue(block, 'relationship-status').toLowerCase() || 'notjoined',
        category,
        seven_day_epc: numericEpc(xmlValue(block, 'seven-day-epc')),
        three_month_epc: numericEpc(xmlValue(block, 'three-month-epc'))
      };
      const score = scoreProspect(item);
      return { ...item, ...score };
    }).filter(item => /^\\d+$/.test(item.advertiser_id) && item.relationship_status === 'notjoined');
    return { page, totalMatched, advertisers };
  }));

  const totalMatched = Math.max(0, ...responses.map(item => item.totalMatched));
  const totalPages = Math.max(1, Math.ceil(totalMatched / 100));
  const nextPage = ((pages[pages.length - 1]) % totalPages) + 1;
  const prospects = responses.flatMap(item => item.advertisers);
  let savedCount = 0;
  if (prospects.length) {
    const rows = prospects.map(item => ({
      network_key: 'cj',
      advertiser_id: item.advertiser_id,
      advertiser_name: item.advertiser_name,
      program_url: /^https:\\/\\//i.test(item.program_url) ? item.program_url : '',
      account_status: item.account_status,
      relationship_status: item.relationship_status,
      category: item.category,
      seven_day_epc: item.seven_day_epc,
      three_month_epc: item.three_month_epc,
      priority_score: item.priority_score,
      priority_reason: item.priority_reason,
      last_seen_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }));
    const { data, error } = await db.from('cj_advertiser_prospects')
      .upsert(rows, { onConflict: 'network_key,advertiser_id' }).select('advertiser_id');
    if (error) throw error;
    savedCount = data?.length || 0;
  }
  const { error: cursorSaveError } = await db.from('site_settings').upsert({
    key: 'cj_prospect_discovery',
    value: { next_page: nextPage, last_page_start: firstPage, last_page_end: pages[pages.length - 1], total_matched: totalMatched, last_run_at: new Date().toISOString() },
    updated_at: new Date().toISOString()
  }, { onConflict: 'key' });
  if (cursorSaveError) throw cursorSaveError;

  return {
    status: 'completed',
    total_matched: totalMatched,
    pages_scanned: pages,
    advertisers_returned: prospects.length,
    saved_count: savedCount,
    next_page: nextPage,
    priority_method: 'transparent rule-based score (active status, official programme URL, category data and 3-month EPC)',
    message: 'Non-joined advertisers were saved as research prospects only. No applications were submitted, no approval status was changed and no non-joined products were imported.'
  };
}

export async function listCjAdvertiserProspects(db, limit = 50) {
  const [{ data: prospects, error }, { data: cursor, error: cursorError }, { count: total, error: countError }] = await Promise.all([
    db.from('cj_advertiser_prospects').select('advertiser_id,advertiser_name,program_url,account_status,category,seven_day_epc,three_month_epc,priority_score,priority_reason,application_status,last_seen_at')
      .order('priority_score', { ascending: false }).order('last_seen_at', { ascending: false }).limit(limit),
    db.from('site_settings').select('value').eq('key', 'cj_prospect_discovery').maybeSingle(),
    db.from('cj_advertiser_prospects').select('id', { count: 'exact', head: true })
  ]);
  if (error) throw error;
  if (cursorError) throw cursorError;
  if (countError) throw countError;
  return { prospects: prospects || [], total_saved: total || 0, last_run_at: cursor?.value?.last_run_at || null,
    next_page: cursor?.value?.next_page || 1, total_matched: cursor?.value?.total_matched || 0 };
}
