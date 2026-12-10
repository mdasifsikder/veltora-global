'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { runTechnicalSeoAudit } = require('../lib/seo-technical-audit.cjs');

test('technical SEO audit checks homepage metadata, robots, sitemap and admin noindex', async () => {
  const pages = {
    '/': '<html><head><title>Veltora Global</title><meta name="description" content="Independent product discovery"><link rel="canonical" href="https://veltora-global.netlify.app/"><script type="application/ld+json">{}</script></head><body>GTM-KCC7PNZ4</body></html>',
    '/robots.txt': 'User-Agent: *\nDisallow: /api/\nSitemap: https://veltora-global.netlify.app/sitemap.xml',
    '/sitemap.xml': '<?xml version="1.0"?><urlset><url><loc>https://veltora-global.netlify.app/</loc></url></urlset>',
    '/admin': '<html><head><meta name="robots" content="noindex, nofollow"></head></html>'
  };
  const fetchImpl = async url => {
    const path = new URL(url).pathname;
    const body = pages[path] || '';
    return { status: 200, ok: true, headers: { get: () => path.endsWith('.xml') ? 'application/xml' : 'text/html' }, text: async () => body };
  };
  const result = await runTechnicalSeoAudit('https://veltora-global.netlify.app', fetchImpl);
  assert.match(result.report, /LIVE TECHNICAL SEO AUDIT/);
  assert.equal(result.checks.home, 200);
  assert.equal(result.checks.description, true);
  assert.equal(result.checks.canonical, true);
  assert.equal(result.checks.structuredData, true);
  assert.equal(result.checks.gtm, true);
  assert.equal(result.checks.robotsOk, true);
  assert.equal(result.checks.sitemapOk, true);
  assert.equal(result.checks.adminNoindex, true);
});

test('technical SEO audit records failures instead of falsely reporting success', async () => {
  const result = await runTechnicalSeoAudit('https://veltora-global.netlify.app', async () => { throw new Error('network unavailable'); });
  assert.match(result.report, /Homepage HTTP 0/);
  assert.equal(result.checks.robotsOk, false);
  assert.equal(result.checks.adminNoindex, false);
});
