const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const storefront = fs.readFileSync(path.join(root, 'components/StorefrontClient.js'), 'utf8');
const networkSearch = fs.readFileSync(path.join(root, 'app/api/network-search/route.js'), 'utf8');

test('partner network search starts automatically after a short typing debounce', () => {
  assert.match(storefront, /const debounce=setTimeout\(async\(\)=>\{/);
  assert.match(storefront, /\},450\);/);
  assert.match(storefront, /body:JSON\.stringify\(\{query:term,category,market:marketCountry\}\)/);
});

test('stale searches are aborted and the UI allows the full upstream request budget', () => {
  assert.match(storefront, /const controller=new AbortController\(\)/);
  assert.match(storefront, /return\(\)=>\{clearTimeout\(debounce\);controller\.abort\(\);\}/);
  assert.match(storefront, /},12000\)/);
});

test('category-only discovery is supported without inventing product matches', () => {
  assert.match(networkSearch, /term\.length < 2 && category === 'All'/);
  assert.match(networkSearch, /category !== 'All' && !categoryMatches\(advertiser\.category, category\)/);
});

test('joined and active advertiser eligibility is cached briefly and concurrent lookups are deduplicated', () => {
  assert.match(networkSearch, /ADVERTISER_CACHE_TTL_MS = 5 \* 60 \* 1000/);
  assert.match(networkSearch, /advertiserInFlight\.has\(cacheKey\)/);
  assert.match(networkSearch, /item\.relationship === 'joined' && item\.status === 'active'/);
});

test('network search never enables checkout for unverified country candidates', () => {
  assert.match(networkSearch, /market_status: 'unverified'/);
  assert.match(networkSearch, /purchase_enabled: false/);
  assert.match(networkSearch, /const clickUrl = httpsUrl\(item\?\.linkCode\?\.clickUrl\)/);
  assert.match(networkSearch, /tracking_link_available: true/);
  assert.doesNotMatch(networkSearch, /affiliate_url: clickUrl/);
});


test('CJ advertiser discovery uses OR keywords and caches each buyer query', () => {
  assert.ok(networkSearch.includes('function buildAdvertiserLookupKeywords(term)'));
  assert.ok(networkSearch.includes("return tokens.join(' ')"));
  assert.ok(networkSearch.includes("lookupUrl.searchParams.set('keywords', keywords)"));
  assert.ok(networkSearch.includes('getJoinedActiveAdvertisers(cid, token, term)'));
  assert.ok(networkSearch.includes("const cacheKey = cid + ':' + (keywords || 'all')"));
});

test('CJ product search ranks joined advertisers and accepts partial phrase matches', () => {
  assert.ok(networkSearch.includes('const rankedAdvertisers = [...advertisers].sort'));
  assert.ok(networkSearch.includes('advertiserRelevance(b) - advertiserRelevance(a)'));
  assert.ok(networkSearch.includes('searchTokens.some(word => searchableText.includes(word))'));
  assert.ok(networkSearch.includes('const relevance = product =>'));
  assert.ok(networkSearch.includes('titleText.includes(phrase) ? 12 : 0'));
  assert.ok(networkSearch.includes('return relevance(b) - relevance(a)'));
  assert.ok(!networkSearch.includes('terms.every(word =>'));
});


test('an empty keyword lookup is not misreported as zero joined programmes', () => {
  assert.ok(networkSearch.includes("const status = term ? 'no_matching_joined_active_advertisers' : 'no_joined_active_advertisers'"));
  assert.ok(networkSearch.includes('No joined and active CJ advertiser programme matched this product search.'));
});

test('indexed search results are scoped to the selected market and query', () => {
  assert.ok(storefront.includes("serverSearchTerm===marketCountry+'|'+query.trim()"));
  assert.ok(storefront.includes("setServerSearchTerm(marketCountry+'|'+term)"));
  assert.ok(storefront.includes("serverSearchTerm!==marketCountry+'|'+term"));
});
