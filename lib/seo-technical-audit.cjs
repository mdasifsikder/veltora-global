'use strict';

async function readPage(fetchImpl, url) {
  try {
    const response = await fetchImpl(url, {
      cache: 'no-store',
      headers: { 'User-Agent': 'Veltora-Technical-SEO-Audit/1.0' },
      signal: AbortSignal.timeout(5000)
    });
    return {
      status: Number(response.status || 0),
      ok: Boolean(response.ok),
      contentType: response.headers?.get?.('content-type') || '',
      body: String(await response.text()).slice(0, 180000)
    };
  } catch (error) {
    return { status: 0, ok: false, contentType: '', body: '', error: String(error?.message || 'Fetch failed.').slice(0, 180) };
  }
}

async function runTechnicalSeoAudit(siteUrl = 'https://veltora-global.netlify.app', fetchImpl = globalThis.fetch) {
  const base = String(siteUrl || '').replace(/\/+$/, '');
  const [home, robots, sitemap, admin] = await Promise.all([
    readPage(fetchImpl, base + '/'),
    readPage(fetchImpl, base + '/robots.txt'),
    readPage(fetchImpl, base + '/sitemap.xml'),
    readPage(fetchImpl, base + '/admin')
  ]);

  const title = (home.body.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.replace(/\s+/g, ' ').trim() || 'missing';
  const description = /<meta[^>]+name=["']description["'][^>]+content=["'][^"']*["']/i.test(home.body);
  const canonical = /<link[^>]+rel=["']canonical["'][^>]+href=["']https:\/\//i.test(home.body);
  const structuredData = /application\/ld\+json/i.test(home.body);
  const gtm = /GTM-KCC7PNZ4/.test(home.body);
  const robotsOk = robots.ok && /Disallow:\s*\/api\//i.test(robots.body) && /Sitemap:\s*https:\/\//i.test(robots.body);
  const sitemapOk = sitemap.ok && /<urlset[\s>]/i.test(sitemap.body) && /<loc>https:\/\//i.test(sitemap.body);
  const adminNoindex = admin.ok && /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(admin.body);

  return {
    report: [
      'LIVE TECHNICAL SEO AUDIT — READ ONLY',
      'Homepage HTTP ' + home.status + '. Title: ' + title + '. Description meta: ' + (description ? 'present' : 'missing') + '. Canonical: ' + (canonical ? 'present' : 'missing') + '. JSON-LD: ' + (structuredData ? 'present' : 'missing') + '. GTM: ' + (gtm ? 'present' : 'missing') + '.',
      'robots.txt HTTP ' + robots.status + '; API disallow and sitemap declaration: ' + (robotsOk ? 'valid' : 'check required') + '.',
      'sitemap.xml HTTP ' + sitemap.status + '; XML urlset and HTTPS locations: ' + (sitemapOk ? 'valid' : 'check required') + '.',
      'Admin page HTTP ' + admin.status + '; noindex protection: ' + (adminNoindex ? 'present' : 'check required') + '.'
    ].join('\n'),
    checks: { home: home.status, robots: robots.status, sitemap: sitemap.status, admin: admin.status, description, canonical, structuredData, gtm, robotsOk, sitemapOk, adminNoindex }
  };
}

module.exports = { runTechnicalSeoAudit };
