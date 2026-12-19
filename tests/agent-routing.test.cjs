const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveAgentId } = require('../lib/agent-routing.cjs');

const configured = new Set(['ceo-orchestrator','product-research','market-research','marketing-agent','affiliate-auditor','analytics-agent']);

test('keeps an explicitly assigned enabled specialist', () => {
  assert.equal(resolveAgentId('product-research','do a website change',{configuredAgentIds:configured}),'product-research');
});

test('routes country and shipping availability instructions to product research', () => {
  assert.equal(resolveAgentId('ceo','দেশভিত্তিক পণ্যের shipping availability যাচাই কর'), 'product-research');
});

test('routes global traffic and organic growth instructions to marketing', () => {
  assert.equal(resolveAgentId('ceo','সব দেশের জন্য organic marketing traffic plan তৈরি কর'), 'marketing-agent');
});

test('routes new advertiser and affiliate program discovery to market research', () => {
  assert.equal(resolveAgentId('ceo','CJ-তে নতুন advertiser company খুঁজে বের কর'), 'market-research');
});

test('routes code implementation requests to the approval-gated developer agent', () => {
  assert.equal(resolveAgentId('ceo','Implement country-aware product catalog in the website'), 'developer-agent');
});

test('routes social account creation to social agent', () => {
  assert.equal(resolveAgentId('ceo','Create a new Instagram account',{mentionsSocialPlatform:true,requestsSocialAccount:true}), 'social-agent');
});

test('routes vague commands to the CEO orchestrator instead of guessing', () => {
  assert.equal(resolveAgentId('ceo','Please do the needful'), 'ceo-orchestrator');
});

test('routes explicit multi-agent delegation requests through CEO before specialist keyword matching', () => {\n  assert.equal(resolveAgentId('ceo','Coordinate SEO traffic and affiliate partner research; delegate tasks to specialists',{configuredAgentIds:configured}),'ceo-orchestrator');\n});\n