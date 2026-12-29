'use strict';

function clean(value, max = 900) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function buildFactualContentDraft(products, options = {}) {
  const limit = Math.max(1, Math.min(12, Number(options.limit || 8)));
  const sourceRows = Array.isArray(products) ? products : [];
  const eligible = sourceRows.filter((product) =>
    clean(product?.id, 120) &&
    clean(product?.title, 240) &&
    clean(product?.description, 900).length >= 40 &&
    clean(product?.category, 160) &&
    clean(product?.partner_name, 160) &&
    /^https:\/\//i.test(clean(product?.affiliate_url, 2048))
  );
  const selected = eligible.slice(0, limit);
  const sections = selected.map((product) => {
    const id = clean(product.id, 120);
    const title = clean(product.title, 240);
    const category = clean(product.category, 160);
    const merchant = clean(product.partner_name, 160);
    const description = clean(product.description, 900);
    return [
      'PRODUCT ID: ' + id,
      'TITLE: ' + title,
      'CATEGORY: ' + category,
      'MERCHANT: ' + merchant,
      'SOURCE FACT: ' + description,
      '',
      'PRODUCT OVERVIEW DRAFT',
      title + ' is listed in ' + category + ' through ' + merchant + '. The seller-provided description says: ' + description + ' Review the merchant page for the latest product details and terms before making a decision.',
      '',
      'BUYER CHECKLIST DRAFT',
      '- Confirm that the product meets your device, operating-system or use-case requirements on the merchant page.',
      '- Review the merchant\'s current licence, return, renewal and support terms where applicable.',
      '- Check the merchant page for current price and availability; neither is inferred in this draft.',
      '',
      'FAQ DRAFT',
      'Q: What information is confirmed here?\nA: The listing title, category, merchant and seller-provided description shown above.',
      'Q: Are compatibility, price or availability guaranteed?\nA: No. Confirm those details directly on the merchant page before purchase.',
      'Q: Who fulfils the order?\nA: The merchant handles checkout and fulfilment; Veltora is an affiliate discovery platform.',
      '',
      'EDITORIAL LIMITS',
      'No ratings, reviews, discount, performance, stock, shipping, compatibility or country-availability claims were added beyond the source facts.'
    ].join('\n');
  });

  return {
    status: selected.length ? 'drafts_prepared' : 'no_eligible_products',
    reviewed: sourceRows.length,
    eligible: eligible.length,
    drafted: selected.length,
    skipped: Math.max(0, sourceRows.length - selected.length),
    text: sections.join('\n\n---\n\n')
  };
}

module.exports = { buildFactualContentDraft };
