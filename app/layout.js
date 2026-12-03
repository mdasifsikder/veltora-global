import './globals.css';

export const metadata = {
  title: 'Veltora Global | Smart Global Store',
  description: 'Worldwide verified deals with buyer protection, insured shipping to 180+ countries, and 30-day money-back guarantee.'
};

export default function RootLayout({ children }) {
  const adsenseId = process.env.NEXT_PUBLIC_ADSENSE_ID;
  return (
    <html lang="en">
      <head>
        {adsenseId && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseId}`}
            crossOrigin="anonymous"
          />
        )}
      </head>
      <body className="bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}