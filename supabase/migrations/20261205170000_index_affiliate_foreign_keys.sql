create index if not exists idx_affiliate_clicks_product_id
  on public.affiliate_clicks(product_id);

create index if not exists idx_affiliate_conversions_product_id
  on public.affiliate_conversions(product_id);

create index if not exists idx_orders_product_id
  on public.orders(product_id);
