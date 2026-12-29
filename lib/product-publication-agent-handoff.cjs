'use strict';

const { createHash } = require('node:crypto');

function buildProductPublicationHandoffTasks(publishedProducts, options = {}) {
  const rows = (Array.isArray(publishedProducts) ? publishedProducts : [])
    .filter((item) => item && item.id !== undefined && item.id !== null)
    .map((item) => ({
      id: String(item.id),
      linkVerifiedAt: String(item.link_verified_at || ''),
      marketVerifiedAt: String(item.market_verified_at || '')
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  if (!rows.length) return [];

  const eventKey = createHash('sha256')
    .update(rows.map((row) => [row.id, row.linkVerifiedAt, row.marketVerifiedAt].join('|')).join('\n'))
    .digest('hex')
    .slice(0, 16);
  const productIds = rows.map((row) => row.id);
  const common = [
    'EVENT: Product Quality Agent newly published products after every server-side gate passed.',
    'Event key: ' + eventKey,
    'Newly published product IDs: ' + productIds.join(', '),
    'Use only these product IDs and their current verified database facts.',
    'Do not modify products, publication status, affiliate links, market evidence or settings.',
    'No external publishing, social posting, messaging, outreach, paid spend or advertiser applications.'
  ].join('\n');

  const tasks = [];
  if (options.contentEnabled === true) {
    tasks.push({
      agent_name: 'content-agent',
      title: 'Product publication handoff: factual content ' + eventKey,
      command: common + '\n\nCONTENT AGENT: Create concise factual product descriptions, buyer FAQs and helpful how-to/comparison drafts for the listed newly published products only. Cite the exact product fields used. Do not invent specifications, price, ratings, stock, compatibility or country claims. Save drafts in the task result for owner review.'
    });
  }
  if (options.marketingEnabled === true) {
    tasks.push({
      agent_name: 'marketing-agent',
      title: 'Product publication handoff: organic channel assets ' + eventKey,
      command: common + '\n\nMARKETING GROWTH AGENT: Map the listed newly published products to suitable organic search, visual discovery, video, opt-in newsletter, PR/community and CRO opportunities. Prepare platform-native creative briefs and short-form storyboards using verified product facts only. State audience, objective, format, CTA, KPI, cost, risks and connection/approval requirements. Content Agent owns factual product descriptions; do not duplicate its product-copy work.'
    });
  }
  return tasks;
}

module.exports = { buildProductPublicationHandoffTasks };
