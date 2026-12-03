export default function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora.global';
  return [
    { url: base, lastModified: new Date() },
    { url: `${base}/track`, lastModified: new Date() },
    { url: `${base}/policies`, lastModified: new Date() },
  ];
}