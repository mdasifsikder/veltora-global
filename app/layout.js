import './globals.css';
import Script from 'next/script';
import ConsentManager from '../components/ConsentManager';
import VeltoraSupportChat from '../components/VeltoraSupportChat';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://veltora-global.vercel.app';

const siteDescription = 'Veltora Global is an independent product discovery platform for comparing useful finds from independent sellers, checking seller details and choosing where to shop.';
const socialDescription = 'Discover products, compare seller details and explore independent shopping guides on Veltora Global. Final purchases are completed with each seller.';

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: 'Veltora Global',
      url: siteUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${siteUrl}/veltora-global-logo.svg`,
      },
      description: siteDescription,
    },
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      name: 'Veltora Global',
      alternateName: 'Veltora Global Independent Product Discovery',
      url: siteUrl,
      description: siteDescription,
      publisher: { '@id': `${siteUrl}/#organization` },
      inLanguage: 'en',
    },
  ],
};

export const metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: 'Veltora Global',
  title: {
    default: 'Veltora Global — Independent Shopping & Product Discovery',
    template: '%s | Veltora Global',
  },
  description: siteDescription,
  keywords: [
    'Veltora Global',
    'Veltora Global shopping',
    'independent product discovery',
    'compare independent sellers',
    'online shopping guides',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: 'Veltora Global',
    title: 'Veltora Global — Independent Shopping & Product Discovery',
    description: socialDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Veltora Global — Independent Shopping & Product Discovery',
    description: socialDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
  // Google Search Console site ownership verification.
  other: {
    'google-site-verification': 'uYTuAYcL6e_pTz7UYCgaTqNz6a0ZvkjYuGRDgTaXm8c',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2661036936692240"
          crossOrigin="anonymous"
        />
        <meta
          name="impact-site-verification"
          content="92ee1da3-67ba-4ca1-925f-edd130ed42c0"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className="bg-slate-50 text-slate-900">
        <Script id="gtm-consent-default" strategy="beforeInteractive">
          {`window.dataLayer = window.dataLayer || [];
          window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
          window.gtag('consent','default',{
            analytics_storage:'denied',
            ad_storage:'denied',
            ad_user_data:'denied',
            ad_personalization:'denied',
            functionality_storage:'granted',
            security_storage:'granted',
            wait_for_update:500
          });`}
        </Script>
        {children}
        <ConsentManager />
        <VeltoraSupportChat />
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-KCC7PNZ4');`}
        </Script>
      </body>
    </html>
  );
}
