export default function robots() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/admin', '/api/auth', '/api/agent-run'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
