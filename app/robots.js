export default function robots() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.netlify.app';

  return {
    rules: {
      userAgent: '*',
      // Public storefront and product pages remain crawlable.
      // Private routes return X-Robots-Tag: noindex; do not block crawling,
      // otherwise search engines cannot see the noindex instruction.
      disallow: ['/api/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
