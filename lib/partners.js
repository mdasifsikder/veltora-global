// Affiliate URLs must come from the merchant or affiliate network.
// There is no universal affiliate URL format; never fabricate a tracking deep link.
export function buildAffiliateUrl(_partner, verifiedProductUrl=''){
 try{const url=new URL(verifiedProductUrl);return url.protocol==='https:'?url.toString():'';}catch{return '';}
}
export function matchPartner(partners,networkName=''){
 const active=(partners||[]).filter(p=>p.active);
 if(!active.length)return null;
 const match=active.find(p=>String(p.name||'').toLowerCase()===String(networkName||'').toLowerCase());
 return match||null;
}
export async function getActivePartners(){return [];}
export function productWithPartner(product,partners){
 const partner=matchPartner(partners,product.affiliate_network||'');
 return {...product,partner_name:partner?.name||product.partner_name||'',affiliate_url:buildAffiliateUrl(partner,product.affiliate_url||'')};
}
