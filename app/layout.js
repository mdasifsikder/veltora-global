import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Veltora Global | Discover Products, Shop Direct',
    template: '%s | Veltora Global',
  },
  description: 'Discover selected products from independent sellers. Explore verified affiliate offers with transparent seller-led checkout.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: 'Veltora Global',
    title: 'Veltora Global | Discover Products, Shop Direct',
    description: 'Discover selected products from independent sellers and shop with transparent seller-led checkout.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Veltora Global | Discover Products, Shop Direct',
    description: 'Discover selected products from independent sellers and shop with transparent seller-led checkout.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }) {
  return <html lang="en"><body className="bg-slate-50 text-slate-900">{children}</body></html>;
}
