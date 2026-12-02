export default function sitemap() {
  const base = 'https://vercel.app';
  return [
    { url: base, lastModified: new Date() },
    { url: `${base}/track`, lastModified: new Date() },
    { url: `${base}/policies`, lastModified: new Date() },
  ];
}
