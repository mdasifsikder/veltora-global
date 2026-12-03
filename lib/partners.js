import { supabase } from './supabase';

// Builds a tracked affiliate URL: base_url + product search path + ?param=tracking_id
function buildAffiliateUrl(partner, productTitle) {
  if (!partner || !partner.base_url) return '';
  const base = partner.base_url.endsWith('/') ? partner.base_url : partner.base_url + '/';
  const searchPath = partner.tracking_id
    ? `?s=${encodeURIComponent(productTitle)}`
    : `?s=${encodeURIComponent(productTitle)}`;
  try {
    const url = new URL(base + searchPath.replace(/^\?/, ''));
    if (partner.tracking_id && partner.tracking_param) {
      url.searchParams.set(partner.tracking_param, partner.tracking_id);
    }
    return url.toString();
  } catch {
    return partner.base_url;
  }
}

// Picks the best active partner for a category: specialists first, then highest commission
export function matchPartner(partners, category) {
  const active = (partners || []).filter((p) => p.active);
  if (active.length === 0) return null;
  const cat = (category || '').toLowerCase();
  const specialists = active.filter(
    (p) => (p.category_specialty || 'All').toLowerCase() === cat
  );
  const pool = specialists.length > 0 ? specialists : active.filter((p) => (p.category_specialty || 'All') === 'All');
  const candidates = pool.length > 0 ? pool : active;
  return candidates.reduce((best, p) =>
    Number(p.commission_pct || 0) > Number(best.commission_pct || 0) ? p : best
  , candidates[0]);
}

export async function getActivePartners() {
  const { data } = await supabase.from('affiliate_partners').select('*').eq('active', true);
  return data || [];
}

export function productWithPartner(p, partners) {
  const partner = matchPartner(partners, p.category);
  if (partner) {
    return {
      ...p,
      partner_name: partner.name,
      affiliate_url: buildAffiliateUrl(partner, p.title)
    };
  }
  return { ...p, partner_name: '', affiliate_url: '' };
}

export { buildAffiliateUrl };
