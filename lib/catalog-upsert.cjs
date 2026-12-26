'use strict';

const IDENTITY_FIELDS = ['affiliate_network', 'network_advertiser_id', 'network_product_id'];
const REFRESH_FIELDS = [
  'title', 'description', 'category', 'supplier_price', 'selling_price',
  'image_url', 'supplier_url', 'partner_name', 'merchant_url', 'affiliate_link', 'affiliate_url', 'link_verified_at',
  'network_catalog_id', 'currency', 'disclosure'
];

function identityOf(product) {
  return Object.fromEntries(IDENTITY_FIELDS.map((key) => [key, String(product?.[key] || '').trim()]));
}

function refreshFieldsOf(product, existing = null) {
  const fields = Object.fromEntries(REFRESH_FIELDS
    .filter((key) => product?.[key] !== undefined)
    .filter((key) => !['affiliate_link', 'affiliate_url', 'link_verified_at'].includes(key) || String(product[key] || '').trim().length > 0)
    .map((key) => [key, product[key]]));
  const existingDescription = String(existing?.description || '').trim();
  const incomingDescription = String(fields.description || '').trim();
  // Do not let a shorter provider-feed snippet overwrite a longer, already
  // reviewed description. The feed may refresh other factual fields normally.
  if (existingDescription.length > incomingDescription.length) delete fields.description;
  return fields;
}

async function upsertAffiliateProductDraft(db, product) {
  const identity = identityOf(product);
  if (IDENTITY_FIELDS.some((key) => !identity[key])) {
    throw new Error('Network, advertiser and product IDs are required for safe catalog deduplication.');
  }

  const findExisting = async () => {
    const query = db.from('products').select('id,description')
      .eq('affiliate_network', identity.affiliate_network)
      .eq('network_advertiser_id', identity.network_advertiser_id)
      .eq('network_product_id', identity.network_product_id)
      .maybeSingle();
    const { data, error } = await query;
    if (error) throw error;
    return data;
  };

  const updateExisting = async (existing) => {
    // Refresh factual catalog fields and a newly provider-issued tracking URL
    // with its trusted timestamp. Preserve publication state and checkout settings.
    const { data, error } = await db.from('products')
      .update(refreshFieldsOf(product, existing))
      .eq('id', existing.id)
      .select('id')
      .single();
    if (error) throw error;
    return { id: data.id, inserted: false, updated: true };
  };

  const existing = await findExisting();
  if (existing) return updateExisting(existing);

  const { data, error } = await db.from('products')
    .insert(product)
    .select('id')
    .single();

  if (!error && data?.id) return { id: data.id, inserted: true, updated: false };

  // A concurrent import may have inserted the same network identity after
  // our first lookup. Re-read and refresh rather than losing the feed update.
  if (error?.code === '23505') {
    const raced = await findExisting();
    if (raced) return updateExisting(raced);
  }
  if (error) throw error;
  throw new Error('Catalog write did not return a product ID.');
}

module.exports = { IDENTITY_FIELDS, REFRESH_FIELDS, identityOf, refreshFieldsOf, upsertAffiliateProductDraft };
