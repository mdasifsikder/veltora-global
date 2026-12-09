const RETAIL_CATEGORIES = [
  'apparel', 'clothing', 'fashion', 'shoes', 'footwear', 'accessories', 'consumer electronics',
  'electronics', 'computers', 'computer hardware', 'home appliances', 'furniture', 'kitchen',
  'garden', 'tools and supplies', 'beauty', 'personal care', 'jewelry', 'jewellery', 'watches',
  'sporting goods', 'sports', 'outdoor', 'toys', 'baby', 'pet supplies', 'automotive parts',
  'grocery', 'flowers', 'office furniture', 'office supplies', 'luggage', 'home decor',
  'lighting', 'musical instruments', 'books', 'arts and crafts', 'bedding', 'mattresses'
];
const ADJACENT_CATEGORIES = ['gourmet', 'food', 'health and wellness', 'fitness', 'hobby', 'crafts'];
const LOW_FIT_CATEGORIES = [
  'banking', 'trading', 'credit cards', 'insurance', 'loans', 'mortgage', 'financial',
  'commercial services', 'internet service providers', 'telecommunications'
];

function categoryFit(categories) {
  const values = (Array.isArray(categories) ? categories : [categories])
    .map(value => String(value || '').toLowerCase().trim()).filter(Boolean);
  const joined = values.join(' | ');
  if (LOW_FIT_CATEGORIES.some(term => joined.includes(term))) {
    return { points: -25, label: 'low fit for retail product discovery' };
  }
  if (RETAIL_CATEGORIES.some(term => joined.includes(term))) {
    return { points: 35, label: 'strong retail product-category fit' };
  }
  if (ADJACENT_CATEGORIES.some(term => joined.includes(term))) {
    return { points: 20, label: 'adjacent lifestyle-category fit' };
  }
  return { points: 0, label: values.length ? 'retail fit not established' : 'category not supplied' };
}

function boundedEpcPoints(value, multiplier, cap) {
  const epc = Number(value);
  if (!Number.isFinite(epc) || epc <= 0) return 0;
  return Math.min(cap, Math.round(Math.log10(epc + 1) * multiplier));
}

function scoreProspect(item = {}) {
  const reasons = [];
  let score = 0;
  if (String(item.account_status || '').toLowerCase() === 'active') {
    score += 15;
    reasons.push('active programme');
  }
  if (/^https:\/\//i.test(String(item.program_url || ''))) {
    score += 10;
    reasons.push('official programme page available');
  }
  const fit = categoryFit(item.category);
  score += fit.points;
  reasons.push(fit.label);
  if (Number(item.three_month_epc) > 0) {
    const points = boundedEpcPoints(item.three_month_epc, 8, 20);
    score += points;
    reasons.push('3-month EPC signal +' + points);
  }
  if (Number(item.seven_day_epc) > 0) {
    const points = boundedEpcPoints(item.seven_day_epc, 4, 10);
    score += points;
    reasons.push('7-day EPC signal +' + points);
  }
  return {
    priority_score: Math.max(0, Math.min(100, score)),
    priority_reason: reasons.join('; ') || 'limited CJ programme data'
  };
}

module.exports = { scoreProspect, categoryFit };
