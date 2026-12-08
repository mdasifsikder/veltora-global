export default function robots() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';

  return {
    rules: {
      userAgent: '*',
      allow: ['/admin', '/owner-networks'],
      disallow: ['/api/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
