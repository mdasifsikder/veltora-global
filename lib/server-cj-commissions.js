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

function payoutStatusFor(record) {
  const validation = String(record.validationStatus || '').toUpperCase();
  const action = String(record.actionStatus || '').toLowerCase();
  if (validation === 'DECLINED') return 'not_eligible';
  if (action === 'closed') return 'prepared_for_payment';
  if (action === 'locked') return 'in_payout_cycle';
  if (validation === 'ACCEPTED') return 'approved_not_locked';
  return 'not_ready';
}

function statusFor(record) {
  const validation = String(record.validationStatus || '').toUpperCase();
  const action = String(record.actionStatus || '').toLowerCase();
  if (validation === 'DECLINED') return 'rejected';
  if (validation === 'ACCEPTED' || action === 'locked' || action === 'closed') return 'approved';
  return 'pending';
}

async function fetchPage({ pat, cid, since, before, cursor }) {
  const args = [
    'forPublishers: ["' + cid + '"]',
    'sincePostingDate: "' + since + '"',
    'beforePostingDate: "' + before + '"'
  ];
  if (cursor) args.push('sinceCommissionId: "' + cursor + '"');
  const query = '{ publisherCommissions(' + args.join(', ') + ') { count payloadComplete maxCommissionId records { commissionId advertiserName postingDate eventDate pubCommissionAmountUsd actionStatus validationStatus orderId original } } }';
  const response = await fetch('https://commissions.api.cj.com/query', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
    body: query,
    signal: AbortSignal.timeout(25000),
    cache: 'no-store'
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.errors?.length || !payload.data?.publisherCommissions) {
    const detail = payload.errors?.[0]?.message || payload.message || 'CJ Commission Detail API request failed.';
    throw new Error(String(detail).replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 220));
  }
  return payload.data.publisherCommissions;
}

export async function syncCjCommissions(db) {
  const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
    .select('id,publisher_id').eq('network_key', 'cj').maybeSingle();
  if (accountError) throw accountError;
  if (!account) return { status: 'not_configured', synced: 0, message: 'CJ account is not configured.' };

  const { data: saved, error: credentialError } = await db.from('affiliate_network_credentials')
    .select('encrypted_payload,connection_status').eq('network_account_id', account.id).maybeSingle();
  if (credentialError) throw credentialError;
  if (!saved?.encrypted_payload || saved.connection_status !== 'connected') {
    return { status: 'not_connected', synced: 0, message: 'CJ API credentials are not verified; commission sync was skipped.' };
  }

  const credentials = decrypt(saved.encrypted_payload);
  const pat = String(credentials.api_token || '').trim();
  const cid = String(credentials.company_id || '').trim();
  if (!pat || !/^\d+$/.test(cid)) throw new Error('CJ PAT or Publisher Company ID is missing or invalid.');

  const { data: cursorRow, error: cursorError } = await db.from('site_settings')
    .select('value').eq('key', 'cj_commission_sync').maybeSingle();
  if (cursorError) throw cursorError;
  const prior = cursorRow?.value || {};
  const now = new Date();
  const before = now.toISOString();
  const resumable = Boolean(prior.window_start && prior.next_cursor && Date.parse(prior.window_start) > now.getTime() - 31 * 86400000);
  const since = resumable ? prior.window_start : new Date(now.getTime() - 30 * 86400000).toISOString();
  let cursor = resumable ? String(prior.next_cursor) : '';
  let synced = 0, insertedOrUpdated = 0, pages = 0, hasMore = false;
  const maxPagesPerRun = 3;

  while (pages < maxPagesPerRun) {
    const page = await fetchPage({ pat, cid, since, before, cursor });
    pages += 1;
    const records = Array.isArray(page.records) ? page.records : [];
    const rows = records.filter(record => /^\d+$/.test(String(record.commissionId || ''))).map(record => {
      const amount = Number(record.pubCommissionAmountUsd);
      if (!Number.isFinite(amount)) return null;
      const status = statusFor(record);
      const notes = [
        'Advertiser: ' + String(record.advertiserName || 'CJ advertiser').slice(0, 160),
        'Action: ' + String(record.actionStatus || 'unknown'),
        'Validation: ' + String(record.validationStatus || 'unknown'),
        record.orderId ? 'Order: ' + String(record.orderId).slice(0, 100) : '',
        'Original transaction: ' + (record.original === false ? 'no (correction)' : 'yes/unspecified')
      ].filter(Boolean).join(' | ');
      return {
        network_name: 'CJ Affiliate',
        external_conversion_id: String(record.commissionId),
        product_id: null,
        commission_amount: amount,
        currency: 'USD',
        status,
        payout_status: payoutStatusFor(record),
        occurred_at: record.eventDate || record.postingDate || null,
        approved_at: status === 'approved' ? new Date().toISOString() : null,
        notes
      };
    }).filter(Boolean);

    if (rows.length) {
      const { data, error } = await db.from('affiliate_conversions')
        .upsert(rows, { onConflict: 'network_name,external_conversion_id' })
        .select('id');
      if (error) throw new Error('CJ commission records could not be saved: ' + error.message);
      insertedOrUpdated += data?.length || 0;
      synced += rows.length;
    }

    hasMore = page.payloadComplete === false;
    if (!hasMore) break;
    const next = String(page.maxCommissionId || '');
    if (!/^\d+$/.test(next) || next === cursor) {
      throw new Error('CJ indicated more commission records but returned no usable pagination cursor.');
    }
    cursor = next;
  }

  const nextCursor = hasMore ? cursor : '';
  const state = {
    window_start: since,
    next_cursor: nextCursor,
    last_run_at: before,
    last_complete_at: hasMore ? (prior.last_complete_at || null) : before,
    last_page_count: pages,
    last_synced_records: synced,
    status: hasMore ? 'partial' : 'completed'
  };
  const { error: saveError } = await db.from('site_settings').upsert({
    key: 'cj_commission_sync', value: state, updated_at: before
  }, { onConflict: 'key' });
  if (saveError) throw saveError;

  return {
    status: state.status, synced, saved: insertedOrUpdated, pages,
    has_more: hasMore, window_start: since, last_run_at: before,
    message: hasMore
      ? 'CJ commission sync reached the safe per-run page limit; the next daily run will resume this same window.'
      : 'CJ commission sync completed for the rolling 30-day posting window. Records are idempotently updated by CJ commission ID; corrections remain separate signed ledger entries.'
  };
}
