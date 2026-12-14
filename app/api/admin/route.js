import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../lib/server-admin';
import browserPolicy from '../../../lib/browser-agent-policy.cjs';
const { classifyReadOnlyBrowserTask } = browserPolicy;
import publicationGate from '../../../lib/product-publication-gate.cjs';
import safeUrl from '../../../lib/safe-public-url.cjs';
const { resolveVerifiedLinkTimestamp, hasCurrentMarketEvidence } = publicationGate;
const { isAcceptableHttpsUrl } = safeUrl;

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
async function dbOrError() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; } catch (e) { return { response: fail(e.message, 503) }; }
}

export async function GET(req) {
  const { db, response } = await dbOrError();
  if (response) return response;
  const type = new URL(req.url).searchParams.get('type') || 'overview';
  if (type === 'ads') {
    const { data, error } = await db.from('site_settings').select('value').eq('key','adsense').maybeSingle();
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ads: data?.value || { enabled:false, client_id:'', slot_id:'' } });
  }
  if (type === 'categories') {
    const { data, error } = await db.from('product_categories').select('id,parent_id,slug,name,description,is_active,sort_order')
      .eq('is_active', true).order('sort_order', { ascending: true }).order('name', { ascending: true });
    if (error && error.code === '42P01') {
      return NextResponse.json({ categories: [
        { name: 'Electronics' }, { name: 'Fashion' }, { name: 'Home & Kitchen' },
        { name: 'Beauty & Personal Care' }, { name: 'Health & Wellness' }, { name: 'Sports & Outdoors' },
        { name: 'Toys & Games' }, { name: 'Books' }, { name: 'Software & AI' },
        { name: 'Automotive' }, { name: 'Grocery' }, { name: 'Office & School' },
        { name: 'Jewelry & Accessories' }, { name: 'Travel & Luggage' }, { name: 'Pet Supplies' }, { name: 'Other' }
      ], taxonomy_ready: false });
    }
    if (error) return fail(error.message, 500);
    return NextResponse.json({ categories: data || [], taxonomy_ready: true });
  }
  if (type === 'products') {
    const page = Math.max(1, Math.min(100000, Number.parseInt(new URL(req.url).searchParams.get('page') || '1', 10) || 1));
    const pageSize = Math.max(1, Math.min(100, Number.parseInt(new URL(req.url).searchParams.get('page_size') || '100', 10) || 100));
    const from = (page - 1) * pageSize;
    const query = String(new URL(req.url).searchParams.get('q') || '').trim().slice(0, 100);
    let productQuery = db.from('products')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    if (query.length >= 2) productQuery = productQuery.textSearch('search_vector', query, { type: 'websearch', config: 'simple' });
    const { data, error, count } = await productQuery.range(from, from + pageSize - 1);
    if (error) return fail(error.message, 500);
    return NextResponse.json({
      products: data || [],
      total: Number(count || 0),
      page,
      page_size: pageSize,
      has_more: from + (data || []).length < Number(count || 0)
    });
  }
  if (type === 'partners') {
    const page = Math.max(1, Math.min(100000, Number.parseInt(new URL(req.url).searchParams.get('page') || '1', 10) || 1));
    const pageSize = Math.max(1, Math.min(200, Number.parseInt(new URL(req.url).searchParams.get('page_size') || '200', 10) || 200));
    const from = (page - 1) * pageSize;
    const { data, error, count } = await db.from('affiliate_partners')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) return fail(error.message, 500);
    return NextResponse.json({
      partners: data || [],
      total: Number(count || 0),
      page,
      page_size: pageSize,
      has_more: from + (data || []).length < Number(count || 0)
    });
  }
  const { data: automationRow, error: automationError } = await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
  if (automationError) return fail(automationError.message, 500);
  const automation_control = automationRow?.value || { emergency_stop: false, auto_business_enabled: true };
  const queries = {
    products: db.from('products').select('*', { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100),
    markets: db.from('product_market_availability').select('*').order('updated_at', { ascending: false }).limit(1000),
    partners: db.from('affiliate_partners').select('*', { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: true }).limit(200),
    tasks: db.from('ai_tasks').select('*').order('created_at', { ascending: false }).limit(100),
    logs: db.from('agent_logs').select('*').order('created_at', { ascending: false }).limit(50),
    clicks: db.from('affiliate_clicks').select('*').order('clicked_at', { ascending: false }).limit(100),
    conversions: db.from('affiliate_conversions').select('*').order('created_at', { ascending: false }).limit(200),
    agents: db.from('agent_settings').select('*').order('display_name', { ascending: true }),
    approvals: db.from('agent_approval_requests').select('*').order('requested_at', { ascending: false }).limit(100)
  };
  if (type !== 'overview' && !queries[type]) return fail('Unknown data type.');
  const selected = type === 'overview' ? ['products','markets','partners','tasks','logs','clicks','conversions','agents','approvals'] : [type];
  const entries = await Promise.all(selected.map(async key => [key, await queries[key]]));
  const data = Object.fromEntries(entries.map(([key, result]) => [key, result.data || []]));
  const error = entries.find(([, result]) => result.error)?.[1].error;
  if (error) return fail(error.message, 500);
  return NextResponse.json({ ...data, product_count: type === 'overview' ? Number(entries.find(([key]) => key === 'products')?.[1].count || 0) : undefined, partner_count: type === 'overview' ? Number(entries.find(([key]) => key === 'partners')?.[1].count || 0) : undefined, automation_control });
}

export async function POST(req) {
  const { db, response } = await dbOrError();
  if (response) return response;
  try {
    const body = await req.json();
    const type = body.type;
    if (type === 'browser-agent-status') {
      const connected = body.connected === true;
      const { data, error } = await db.from('agent_settings').upsert({
        id: 'browser-agent', display_name: 'Veltora Local Browser Agent',
        enabled: connected, integration_status: connected ? 'ready' : 'not_connected',
        description: 'Temporarily disabled: browser navigation awaits DNS, redirect and private-network egress protections.',
        capabilities: ['read_public_https_pages','extract_visible_page_text','save_local_screenshot_evidence'],
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' }).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ agent: data });
    }
    if (type === 'browser-agent-recover') {
      const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { data: stale, error: staleError } = await db.from('ai_tasks')
        .select('id,attempt_count,max_attempts').eq('agent_name', 'browser-agent').eq('status', 'running')
        .or('locked_at.is.null,locked_at.lt.' + cutoff).limit(20);
      if (staleError) return fail(staleError.message, 500);
      const recovered = [];
      for (const item of stale || []) {
        const attempts = Number(item.attempt_count || 0);
        const maxAttempts = Math.max(1, Math.min(5, Number(item.max_attempts || 3)));
        const retry = attempts < maxAttempts;
        const { data, error } = await db.from('ai_tasks').update({
          status: retry ? 'queued' : 'failed', locked_at: null,
          next_retry_at: retry ? new Date().toISOString() : null,
          last_error: 'Local browser worker lease expired; recovered on owner PC reconnect.',
          result: retry ? 'Local browser worker restarted; task returned to its queue.' : 'Local browser worker lease expired and retry limit was reached.',
          updated_at: new Date().toISOString()
        }).eq('id', item.id).eq('agent_name', 'browser-agent').eq('status', 'running').select('id,status').maybeSingle();
        if (error) return fail(error.message, 500);
        if (data) recovered.push(data);
      }
      return NextResponse.json({ recovered });
    }
    if (type === 'browser-agent-claim') {
      return fail('Browser-agent execution is temporarily disabled until DNS resolution, redirect validation and private-network egress protections are enforced.', 503);
    }
    if (type === 'browser-agent-result') {
      const id = Number(body.id);
      const status = String(body.status || '');
      const result = String(body.result || '').trim().slice(0, 9000);
      if (!Number.isSafeInteger(id) || id <= 0 || !['completed','failed','needs_approval'].includes(status) || !result) return fail('A valid task ID, result and final status are required.');
      const now = new Date().toISOString();
      const { data, error } = await db.from('ai_tasks').update({ status, result, locked_at: null, next_retry_at: null, last_error: status === 'failed' ? result.slice(0, 500) : '', updated_at: now }).eq('id', id).eq('agent_name', 'browser-agent').eq('status', 'running').select('id,status,result,updated_at').maybeSingle();
      if (error) return fail(error.message, 500);
      if (!data) return fail('The browser task is not currently running or was already completed.', 409);
      let logWarning = false;
      if (status === 'completed') {
        const { error: logError } = await db.from('agent_logs').insert({ agent_name: 'browser-agent', action_summary: result.slice(0, 4000) });
        if (logError) {
          logWarning = true;
          console.error('[browser-agent] completion log insert failed', { taskId: id, code: logError.code || 'unknown' });
        }
      }
      return NextResponse.json({ task: data, log_warning: logWarning });
    }
    if (type === 'category') {
      const input = body.category || {};
      const name = String(input.name || '').trim().slice(0, 100);
      if (name.length < 2) return fail('Category name must contain at least two characters.');
      const slug = name.normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
      if (!slug) return fail('Category name must contain letters or numbers.');
      const parentId = input.parent_id && /^[0-9a-f-]{36}$/i.test(String(input.parent_id)) ? String(input.parent_id) : null;
      const { data, error } = await db.from('product_categories')
        .upsert({ name, slug, parent_id: parentId, is_active: true, updated_at: new Date().toISOString() }, { onConflict: 'slug' })
        .select('id,parent_id,slug,name,description,is_active,sort_order').single();
      if (error && error.code === '42P01') return fail('Category manager is waiting for the reviewed catalog database migration. No live data was changed.', 503);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ category: data });
    }
    if (type === 'product') {
      const p = body.product || {};
      if (!p.title?.trim()) return fail('A product title is required.');
      const affiliateUrl = String(p.affiliate_url || '').trim();
      if (affiliateUrl && !isAcceptableHttpsUrl(affiliateUrl)) return fail('Affiliate destination must be HTTPS without credentials, IP literals, local/internal hostnames or non-standard ports.');
      let existingProduct = null;
      if (p.id) {
        const { data, error } = await db.from('products').select('id,affiliate_url,link_verified_at').eq('id', p.id).maybeSingle();
        if (error) return fail(error.message, 500);
        if (!data) return fail('Product not found.', 404);
        existingProduct = data;
      }
      // Verification belongs to the exact URL and must come from a trusted server-side workflow.
      // Never accept a client-supplied timestamp as proof of a working affiliate redirect.
      const linkVerifiedAt = resolveVerifiedLinkTimestamp(existingProduct, affiliateUrl);
      if (p.is_published === true) {
        if (!p.id || !linkVerifiedAt) return fail('Cannot publish: this exact affiliate tracking URL has not been verified by a trusted server-side workflow. HTTPS format alone is not proof.');
        const { data: marketRows, error: marketError } = await db.from('product_market_availability')
          .select('country_code,availability_status,merchant_destination_url,evidence_url,evidence_type,verified_at,expires_at')
          .eq('product_id', p.id).eq('availability_status', 'available');
        if (marketError) return fail(marketError.message, 500);
        if (!hasCurrentMarketEvidence(marketRows)) return fail('Cannot publish: at least one current country-specific availability record with HTTPS merchant evidence is required.');
      }
      if (p.commission_rate !== '' && p.commission_rate != null && (!Number.isFinite(Number(p.commission_rate)) || Number(p.commission_rate) < 0 || Number(p.commission_rate) > 100)) return fail('Commission rate must be between 0 and 100.');
      if (p.image_url && !isAcceptableHttpsUrl(p.image_url)) return fail('Product image URL must be an acceptable HTTPS URL.');
      if (p.checkout_url && !isAcceptableHttpsUrl(p.checkout_url)) return fail('Embedded checkout URL must be an acceptable HTTPS URL.');
      if (p.checkout_embed_enabled === true && !p.checkout_url) return fail('A merchant-approved HTTPS checkout URL is required before enabling embedded checkout.');
      const payload = {
        title: p.title.trim(), description: String(p.description || '').trim(),
        category: p.category || 'Other', image_url: p.image_url || '',
        affiliate_url: affiliateUrl || null, partner_name: p.partner_name || '',
        merchant_url: p.merchant_url || affiliateUrl,
        checkout_url: String(p.checkout_url || '').trim(),
        checkout_embed_enabled: p.checkout_embed_enabled === true,
        affiliate_network: p.affiliate_network || '',
        commission_rate: p.commission_rate === '' || p.commission_rate == null ? null : Number(p.commission_rate),
        commission_type: p.commission_type || 'unknown', is_published: p.is_published === true,
        mode: 'affiliate',
        link_verified_at: linkVerifiedAt,
        disclosure: 'As an affiliate, Veltora Global may earn a commission from qualifying purchases.',
        // Legacy columns are required by the existing database but are not used for affiliate income.
        supplier_price: 0, selling_price: 0
      };
      if (p.id) {
        const { data, error } = await db.from('products').update(payload).eq('id', p.id).select().single();
        if (error) return fail(error.message, 500);
        return NextResponse.json({ product: data });
      }
      const { data, error } = await db.from('products').insert(payload).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ product: data }, { status: 201 });
    }
    if (type === 'product-market') {
      const m = body.market || {};
      const productId = String(m.product_id || '').trim();
      const countryCode = String(m.country_code || '').trim().toUpperCase();
      const availabilityStatus = ['available','unavailable','unknown'].includes(m.availability_status) ? m.availability_status : 'unknown';
      const currency = String(m.currency || '').trim().toUpperCase();
      const destination = String(m.merchant_destination_url || '').trim();
      const evidenceUrl = String(m.evidence_url || '').trim();
      const evidenceType = ['unknown','merchant_page','merchant_api','merchant_terms','network_api','owner_verified'].includes(m.evidence_type) ? m.evidence_type : 'unknown';
      const localPrice = m.local_price === '' || m.local_price == null ? null : Number(m.local_price);
      const checkoutUrl = String(m.checkout_url || '').trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) return fail('Select a valid catalog product.');
      if (!/^[A-Z]{2}$/.test(countryCode)) return fail('Country must be a two-letter ISO country code.');
      if (!['available','unavailable','unknown'].includes(availabilityStatus)) return fail('Invalid market availability status.');
      if (localPrice !== null && (!Number.isFinite(localPrice) || localPrice < 0)) return fail('Local price must be zero or greater.');
      if (availabilityStatus === 'available') {
        if (body.owner_confirmed !== true) return fail('Confirm that you checked the merchant shipping/availability evidence for this country.');
        if (!/^[A-Z]{3}$/.test(currency)) return fail('A three-letter local currency is required for an available market.');
        if (!isAcceptableHttpsUrl(destination)) return fail('A valid HTTPS country-specific merchant/affiliate destination without local or literal-IP hosts is required.');
        if (!isAcceptableHttpsUrl(evidenceUrl)) return fail('A valid HTTPS merchant/network evidence URL without local or literal-IP hosts is required.');
        if (evidenceType === 'unknown') return fail('Choose the actual source of the availability evidence.');
      }
      if (destination && !isAcceptableHttpsUrl(destination)) return fail('Merchant destination must be an acceptable HTTPS URL.');
      if (evidenceUrl && !isAcceptableHttpsUrl(evidenceUrl)) return fail('Evidence URL must be an acceptable HTTPS URL.');
      if (checkoutUrl && !isAcceptableHttpsUrl(checkoutUrl)) return fail('Checkout URL must be an acceptable HTTPS URL.');
      if (m.checkout_embed_enabled === true && !checkoutUrl) return fail('A merchant-approved country checkout URL is required for embedding.');
      let expiresAt = null;
      if (m.expires_at) {
        const parsedExpiry = new Date(m.expires_at);
        if (!Number.isFinite(parsedExpiry.getTime()) || parsedExpiry <= new Date()) return fail('Availability expiry must be a future date.');
        expiresAt = parsedExpiry.toISOString();
      }
      const payload = {
        product_id: productId,
        country_code: countryCode,
        availability_status: availabilityStatus,
        local_price: localPrice,
        currency: currency || '',
        merchant_destination_url: destination,
        checkout_url: checkoutUrl,
        checkout_embed_enabled: m.checkout_embed_enabled === true,
        delivery_note: String(m.delivery_note || '').trim().slice(0, 500),
        evidence_url: evidenceUrl,
        evidence_type: evidenceType,
        verified_at: availabilityStatus === 'available' ? new Date().toISOString() : (evidenceUrl ? new Date().toISOString() : null),
        expires_at: expiresAt,
        updated_at: new Date().toISOString()
      };
      const { data, error } = await db.from('product_market_availability')
        .upsert(payload, { onConflict: 'product_id,country_code' }).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ market: data });
    }
    if (type === 'delete-product-market') {
      if (!body.id) return fail('Market record ID is required.');
      const { error } = await db.from('product_market_availability').delete().eq('id', body.id);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }
    if (type === 'automation-control') {
      const { data: currentRow, error: readError } = await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
      if (readError) return fail(readError.message, 500);
      const current = currentRow?.value || { emergency_stop: false, auto_business_enabled: true };
      const next = {
        emergency_stop: typeof body.emergency_stop === 'boolean' ? body.emergency_stop : current.emergency_stop === true,
        auto_business_enabled: typeof body.auto_business_enabled === 'boolean' ? body.auto_business_enabled : current.auto_business_enabled !== false,
        updated_at: new Date().toISOString(),
        updated_by: 'owner'
      };
      const { error } = await db.from('site_settings').upsert({ key:'automation_control', value:next, updated_at:new Date().toISOString() }, { onConflict:'key' });
      if (error) return fail(error.message, 500);
      return NextResponse.json({ automation_control: next });
    }
    if (type === 'ads-settings') {
      const a = body.ads || {};
      const clientId = String(a.client_id || '').trim();
      const slotId = String(a.slot_id || '').trim();
      if (clientId && !/^ca-pub-[0-9]{10,24}$/.test(clientId)) return fail('Enter a valid Google AdSense publisher ID beginning with ca-pub-.');
      if (slotId && !/^[0-9]{5,20}$/.test(slotId)) return fail('Ad unit ID must contain digits only.');
      if (a.enabled === true && (!clientId || !slotId)) return fail('Publisher ID and ad unit ID are both required to enable ads.');
      const value = { enabled:a.enabled === true, client_id:clientId, slot_id:slotId };
      const { error } = await db.from('site_settings').upsert({ key:'adsense', value, updated_at:new Date().toISOString() }, { onConflict:'key' });
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ads:value });
    }
    if (type === 'delete-product') {
      const { error } = await db.from('products').delete().eq('id', body.id);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }
    if (type === 'partner') {
      const p = body.partner || {};
      if (!p.name?.trim() || !/^https:\/\//i.test(p.base_url || '')) return fail('Partner name and HTTPS website are required.');
      if (!Number.isFinite(Number(p.commission_pct || 0)) || Number(p.commission_pct || 0) < 0 || Number(p.commission_pct || 0) > 100) return fail('Partner commission must be between 0 and 100.');
      const sourceType = ['direct','network'].includes(p.source_type) ? p.source_type : 'direct';
      const programStatus = ['not_applied','applied','approved','rejected','paused'].includes(p.program_status) ? p.program_status : 'not_applied';
      const networkAccountId = sourceType === 'network' ? String(p.network_account_id || '').trim() : null;
      if (sourceType === 'network' && !networkAccountId) return fail('Select the Veltora network account used for this affiliate program.');
      if (networkAccountId) {
        const { data: networkAccount, error: networkError } = await db.from('affiliate_network_accounts').select('id').eq('id', networkAccountId).maybeSingle();
        if (networkError || !networkAccount) return fail('Selected affiliate network account was not found.', 404);
      }
      const payload = { name: p.name.trim(), base_url: p.base_url.trim(), tracking_id: p.tracking_id || '', tracking_param: p.tracking_param || '', category_specialty: p.category_specialty || 'All', commission_pct: Number(p.commission_pct || 0), source_type: sourceType, network_account_id: networkAccountId, program_status: programStatus, active: programStatus === 'approved' };
      const result = p.id ? await db.from('affiliate_partners').update(payload).eq('id', p.id).select().single() : await db.from('affiliate_partners').insert(payload).select().single();
      if (result.error) return fail(result.error.message, 500);
      return NextResponse.json({ partner: result.data });
    }
    if (type === 'delete-partner') {
      const { error } = await db.from('affiliate_partners').delete().eq('id', body.id);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }
    if (type === 'conversion') {
      const c = body.conversion || {};
      const amount = Number(c.commission_amount);
      if (!c.network_name?.trim() || !c.external_conversion_id?.trim() || !Number.isFinite(amount) || amount < 0) return fail('Network, external conversion ID and a non-negative commission amount are required.');
      if (!['USD','EUR','GBP','BDT','JPY','CAD','AUD'].includes((c.currency || 'USD').toUpperCase())) return fail('Unsupported commission currency.');
      const status = ['pending','approved','rejected'].includes(c.status) ? c.status : 'pending';
      const productId = c.product_id ? String(c.product_id) : null;
      const { data, error } = await db.from('affiliate_conversions').insert({
        network_name: c.network_name.trim(), external_conversion_id: c.external_conversion_id.trim(),
        product_id: productId, commission_amount: amount,
        currency: (c.currency || 'USD').toUpperCase(), status,
        occurred_at: c.occurred_at || null, approved_at: status === 'approved' ? new Date().toISOString() : null,
        notes: String(c.notes || '').trim()
      }).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ conversion: data }, { status: 201 });
    }
    if (type === 'task') {
      const command = String(body.command || '').trim();
      if (!command) return fail('Command is required.');
      const browserTask = classifyReadOnlyBrowserTask(command);
      if (browserTask.isBrowserTask && !browserTask.allowed) return fail(browserTask.reason);
      const agentName = browserTask.allowed ? 'browser-agent' : 'ceo';
      const { data, error } = await db.from('ai_tasks').insert({ title: command.slice(0, 120), command, agent_name: agentName, status: 'queued' }).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ task: data, routed_to: agentName, message: agentName === 'browser-agent' ? 'Queued for the owner-run local browser agent. It will only read the supplied public HTTPS page.' : 'Queued for the existing Veltora task worker.' }, { status: 201 });
    }
    return fail('Unsupported action.');
  } catch (error) { return fail(error.message || 'Request failed.', 500); }
}

export async function PATCH(req) {
  const { db, response } = await dbOrError();
  if (response) return response;
  try {
    const body = await req.json();
    if (body.type === 'agent-control') {
      const allowed = ['ceo-orchestrator','affiliate-auditor','catalog-manager','analytics-agent','marketing-agent','security-auditor','market-research','product-research','supplier-verification','seo-agent','content-agent','consumer-psychology-agent','social-agent','traffic-growth','developer-agent','browser-agent'];
      if (!allowed.includes(body.id) || typeof body.enabled !== 'boolean') return fail('Invalid agent control request.');
      const { data: agent, error: lookupError } = await db.from('agent_settings').select('id,integration_status').eq('id', body.id).single();
      if (lookupError || !agent) return fail('Agent configuration not found.', 404);
      if (body.enabled && agent.integration_status !== 'ready') return fail('This agent cannot be enabled until its required integration or owner approval is completed.', 409);
      const { data, error } = await db.from('agent_settings').update({ enabled: body.enabled, updated_at: new Date().toISOString() }).eq('id', body.id).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ agent: data });
    }
    if (body.type === 'approval-decision') {
      if (!body.id || !['approved','rejected'].includes(body.status)) return fail('Invalid approval decision.');
      const note = String(body.owner_note || '').trim().slice(0, 2000);
      if (body.status === 'rejected' && !note) return fail('প্রত্যাখ্যানের কারণ লিখুন।');
      const { data, error } = await db.from('agent_approval_requests')
        .update({ status: body.status, owner_note: note, decided_at: new Date().toISOString(), decided_by: 'owner' })
        .eq('id', body.id).eq('status', 'pending').select().maybeSingle();
      if (error) return fail(error.message, 500);
      if (!data) return fail('এই অনুমতির অনুরোধটি আর অপেক্ষমাণ নেই বা পাওয়া যায়নি।', 409);
      return NextResponse.json({ approval: data, execution_started: false,
        message: body.status === 'approved'
          ? 'অনুমতি সংরক্ষিত হয়েছে। এটি নিজে থেকে কাজ চালু করে না; সংশ্লিষ্ট নিরাপদ workflow আলাদাভাবে যাচাই করতে হবে।'
          : 'অনুরোধ প্রত্যাখ্যান করা হয়েছে।' });
    }
    if (body.type === 'conversion-status') {
      if (!['pending','approved','rejected'].includes(body.status)) return fail('Invalid conversion status.');
      const { data: existingConversion, error: conversionLookupError } = await db.from('affiliate_conversions').select('network_name').eq('id', body.id).maybeSingle();
      if (conversionLookupError) return fail(conversionLookupError.message, 500);
      if (!existingConversion) return fail('Conversion record not found.', 404);
      if (existingConversion.network_name === 'CJ Affiliate') return fail('CJ transaction status is provider-managed and is refreshed automatically. Manual changes are blocked.', 409);
      const { data, error } = await db.from('affiliate_conversions').update({
        status: body.status, approved_at: body.status === 'approved' ? new Date().toISOString() : null
      }).eq('id', body.id).select().single();
      if (error) return fail(error.message, 500);
      return NextResponse.json({ conversion: data });
    }
    if (body.type !== 'task-status') return fail('Unsupported action.');
    const { data, error } = await db.from('ai_tasks').update({ status: body.status, result: body.result || '', updated_at: new Date().toISOString() }).eq('id', body.id).select().single();
    if (error) return fail(error.message, 500);
    return NextResponse.json({ task: data });
  } catch (error) { return fail(error.message || 'Request failed.', 500); }
}
