export default function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';
  const lastModified = new Date();

  return [
    { url: base, lastModified, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/policies`, lastModified, changeFrequency: 'monthly', priority: 0.4 },
  ];
}
