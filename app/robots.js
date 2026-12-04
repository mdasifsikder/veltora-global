export default function robots() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';
  const privateSegment = String(process.env.ADMIN_PANEL_PATH || '').trim();
  const privatePath = /^[a-zA-Z0-9_-]{24,120}$/.test(privateSegment) ? `/${privateSegment}` : '/admin';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/admin', '/api/auth', '/api/agent-run', privatePath],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
