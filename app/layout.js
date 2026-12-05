import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';

const siteDescription = 'Discover products from independent sellers. Review product details and choose where to shop.';
const socialDescription = 'Explore products from independent sellers on Veltora Global. Review each seller’s details before buying.';

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Veltora Global | Independent Product Discovery',
    template: '%s | Veltora Global',
  },
  description: siteDescription,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: 'Veltora Global',
    title: 'Veltora Global | Independent Product Discovery',
    description: socialDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Veltora Global | Independent Product Discovery',
    description: socialDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
  // Google Search Console site ownership verification.
  other: {
    'google-site-verification': 'ia-wt4AGti8Bmd31eQ1ITF5jZg_8-8sw_-jgG5ZiKrg',
  },
};

export default function RootLayout({ children }) {
  return <html lang="en"><body className="bg-slate-50 text-slate-900">{children}</body></html>;
}
