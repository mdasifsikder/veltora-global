'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseGoogleTrendsRss, buildTrendKey, collectGoogleTrendsRss,
  productModelPhrase, matchTrendToJoinedProduct
} = require('../lib/trend-opportunity-collector.cjs');

const now = Date.parse('2026-12-23T00:00:00Z');
const sample = `<?xml version="1.0"?><rss><channel><item>
<title>MyKeyFinder release</title><pubDate>Tue, 22 Dec 2026 10:00:00 GMT</pubDate>
<ht:approx_traffic>2000+</ht:approx_traffic><ht:news_item><ht:news_item_title>MyKeyFinder software update</ht:news_item_title><ht:news_item_url>https://news.example.com/story</ht:news_item_url></ht:news_item>
</item><item><title>Old topic</title><pubDate>Tue, 01 Jan 2020 10:00:00 GMT</pubDate></item></channel></rss>`;

test('parses current country RSS with dated HTTPS provenance and optional news evidence', () => {
  const rows = parseGoogleTrendsRss(sample, 'US', now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'MyKeyFinder release');
  assert.equal(rows[0].geography, 'US');
  assert.equal(rows[0].sources.length, 2);
  assert.equal(rows[0].sources[1].url, 'https://news.example.com/story');
  assert.equal(rows[0].sources[0].approx_traffic_bucket, '2000+');
});

test('rejects invalid country codes and stale or undated feed entries', () => {
  assert.throws(() => parseGoogleTrendsRss(sample, 'USA', now));
  assert.equal(parseGoogleTrendsRss('<rss><item><title>Undated item</title></item></rss>', 'GB', now).length, 0);
});

test('trend keys are stable per country, phrase and observed day', () => {
  const row = parseGoogleTrendsRss(sample, 'US', now)[0];
  assert.equal(buildTrendKey(row), buildTrendKey({...row, title: 'MyKeyFinder release'}));
  assert.notEqual(buildTrendKey(row), buildTrendKey({...row, geography: 'GB'}));
});

test('collector reads only configured country feeds and reports partial failures', async () => {
  const calls = [];
  const result = await collectGoogleTrendsRss({
    geographies: ['US', 'GB'],
    now,
    fetchImpl: async url => {
      calls.push(url);
      if (url.includes('GB')) return {ok: false, status: 503};
      return {ok: true, text: async () => sample};
    }
  });
  assert.equal(calls.length, 2);
  assert.equal(result.geographies_checked, 2);
  assert.equal(result.trends.length, 1);
  assert.match(result.errors[0], /^GB:/);
});

test('model phrase matching requires exact model words and joined active CJ programme evidence', () => {
  const product = {id:'p1',title:'MyKeyFinder 2026 | Find your keys',category:'Software',partner_name:'Abelssoft Int',affiliate_network:'CJ Affiliate',network_product_id:'36',network_advertiser_id:'6260179',network_catalog_id:'118',affiliate_url:'https://track.example.com/click'};
  assert.equal(productModelPhrase(product.title), 'mykeyfinder');
  const trend = parseGoogleTrendsRss(sample, 'US', now)[0];
  const accounts = [{id:'a1',network_key:'cj',status:'approved',enabled:true}];
  const partners = [{name:'Abelssoft Int',network_account_id:'a1',active:true,program_status:'approved'}];
  const matched = matchTrendToJoinedProduct(trend,[product],partners,accounts);
  assert.equal(matched.product.id,'p1');
  assert.equal(matched.evaluation.status,'eligible_for_catalog_draft');
  assert.equal(matched.evaluation.may_publish,false);
  const unrelated = matchTrendToJoinedProduct({...trend,title:'Key finder tips'},[product],partners,accounts);
  assert.equal(unrelated,null);
  const unjoined = matchTrendToJoinedProduct(trend,[product],[],accounts);
  assert.equal(unjoined.evaluation.status,'research_only');
});
