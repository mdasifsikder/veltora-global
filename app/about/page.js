export const metadata = {
  title: 'About Veltora Global',
  description: 'Learn about Veltora Global and how our product discovery and affiliate referral service works.',
  alternates: { canonical: '/about' },
  openGraph: { url: '/about' },
};

export default function AboutPage() {
  return <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-800"><article className="mx-auto max-w-3xl space-y-6 rounded-3xl border bg-white p-6 sm:p-10">
    <a href="/" className="text-sm font-bold text-blue-700">← Veltora Global</a>
    <p className="text-xs font-bold uppercase tracking-widest text-blue-700">About us</p>
    <h1 className="text-3xl font-black">Discover products with clarity.</h1>
    <p className="text-base leading-8 text-slate-600">Veltora Global is an independent product discovery website. We help visitors explore product information and find participating sellers and retailers. Our aim is to make product discovery straightforward and to clearly explain where a purchase is completed.</p>
    <h2 className="text-lg font-bold">How Veltora works</h2>
    <p className="leading-7 text-slate-600">We may publish links to products offered by third-party merchants. When you choose to shop, you may be sent to the merchant’s website or, where the merchant expressly supports it, see the merchant’s checkout experience embedded on Veltora. The merchant—not Veltora—is responsible for the sale, payment processing, fulfilment, delivery, returns, refunds and customer service.</p>
    <h2 className="text-lg font-bold">Affiliate relationships</h2>
    <p className="leading-7 text-slate-600">Some links may be affiliate links. If you make a qualifying purchase through one of these links, Veltora Global may earn a commission at no additional cost to you. We only intend to publish genuine links associated with participating merchants or affiliate programs. Availability and commission eligibility are controlled by the relevant merchant or network.</p>
    <h2 className="text-lg font-bold">Contact</h2>
    <p className="leading-7 text-slate-600">Questions about Veltora Global? Email <a className="font-semibold text-blue-700 underline" href="mailto:asifsikder188@gmail.com">asifsikder188@gmail.com</a>.</p>
  </article></main>;
}