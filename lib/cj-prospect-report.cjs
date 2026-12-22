function isOfficialCjPublisherSignupUrl(value, advertiserId) {
  const expectedId = String(advertiserId || '').trim();
  if (!/^\d+$/.test(expectedId)) return false;
  try {
    const url = new URL(String(value || ''));
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    const params = [...url.searchParams.entries()];
    if (url.hostname === 'signup.cj.com'
      && url.pathname === '/member/signup/publisher/'
      && params.length === 1
      && url.searchParams.get('cid') === expectedId) return true;
    if (url.hostname === 'public.cj.com'
      && url.pathname === '/signup/publisher'
      && params.length === 1
      && url.searchParams.get('advertiserId') === expectedId) return true;
  } catch {}
  return false;
}

function buildCjPublisherSignupUrl(advertiserId) {
  const id = String(advertiserId || '').trim();
  if (!/^\\d+$/.test(id)) return '';
  const url = new URL('https://signup.cj.com/member/signup/publisher/');
  url.searchParams.set('cid', id);
  return url.toString();
}

function formatEpc(value) {
  if (value === null || value === undefined || value === '') return 'not supplied';
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : 'not supplied';
}

function buildCjProspectSummary(snapshot, limit = 8) {
  if (!snapshot || !Array.isArray(snapshot.prospects)) {
    return [
      'CJ advertiser prospect shortlist: unavailable.',
      'Reason: saved prospect data could not be read. No advertiser application or product publication was attempted.'
    ];
  }

  const prospects = snapshot.prospects
    .filter(item => item && String(item.relationship_status || 'notjoined').toLowerCase() !== 'joined')
    .slice(0, Math.max(0, Math.min(20, Number(limit) || 8)));

  const lines = [
    'CJ ADVERTISER RESEARCH — SAVED PROVIDER DATA',
    'Saved non-joined prospects in database: ' + Number(snapshot.total_saved || 0) + '.',
    'CJ lookup total matched (last recorded discovery): ' + Number(snapshot.total_matched || 0) + '.',
    'Last discovery run: ' + (snapshot.last_run_at || 'not recorded') + '.',
    'Shortlist shown: ' + prospects.length + '.',
    'Ranking is the existing transparent rule-based research score, not a prediction of approval, sales or profit.'
  ];

  if (!prospects.length) {
    lines.push('No saved non-joined prospect rows were available for the shortlist.');
  }

  prospects.forEach((item, index) => {
    const name = String(item.advertiser_name || 'Unnamed CJ advertiser').replace(/[\r\n]+/g, ' ').slice(0, 100);
    const category = Array.isArray(item.category)
      ? item.category.join(', ')
      : String(item.category || 'category not supplied');
    let programUrl = 'official programme URL not supplied';
    try {
      const parsed = new URL(String(item.program_url || ''));
      if (parsed.protocol === 'https:') programUrl = parsed.toString();
    } catch {}
    lines.push(
      (index + 1) + '. ' + name +
      ' | Score: ' + Number(item.priority_score || 0) + '/100' +
      ' | Category: ' + category +
      ' | 7-day EPC: ' + formatEpc(item.seven_day_epc) +
      ' | 3-month EPC: ' + formatEpc(item.three_month_epc) +
      ' | Account status: ' + String(item.account_status || 'not supplied') +
      ' | Programme: ' + programUrl +
      ' | Research signals: ' + String(item.priority_reason || 'limited provider data')
    );
  });

  lines.push(
    'IMPORTANT LIMITS',
    '- EPC is a network-reported historical metric; it is not the merchant commission rate, a demand measurement, a sales guarantee or expected Veltora earnings.',
    '- Non-joined prospects have not approved Veltora. No applications were submitted and no non-joined products or tracking links were imported.',
    '- Serviceable geography, publisher eligibility, current commission terms, cookie window, product feed availability and conversion fit must be verified in the official programme terms before prioritising an application.',
    '- The next safe step is to verify official programme terms and publisher eligibility, then prepare an application pack for owner review. Do not mark a programme applied or approved without provider evidence.'
  );

  return lines;
}

module.exports = { buildCjProspectSummary, isOfficialCjPublisherSignupUrl, buildCjPublisherSignupUrl };
