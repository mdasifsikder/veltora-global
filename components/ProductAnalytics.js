'use client';

import { useEffect } from 'react';

export default function ProductAnalytics({ product }) {
  useEffect(() => {
    if (!product?.id || !product?.title) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({
      event: 'view_item',
      ecommerce: {
        currency: product.currency || 'USD',
        items: [{
          item_id: String(product.id),
          item_name: product.title,
          item_category: product.category || 'Product discovery',
          item_brand: product.partner_name || 'Partner seller',
        }],
      },
    });
  }, [product?.id, product?.title, product?.category, product?.partner_name, product?.currency]);

  return null;
}
