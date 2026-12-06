export const metadata = {
  title: 'Contact Veltora Global',
  description: 'Contact Veltora Global for website and affiliate partnership enquiries.',
  alternates: { canonical: '/contact' },
  openGraph: { url: '/contact' },
};

export default function ContactPage() {
  return <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-800"><article className="mx-auto max-w-2xl space-y-6 rounded-3xl border bg-white p-6 sm:p-10">
    <a href="/" className="text-sm font-bold text-blue-700">← Veltora Global</a>
    <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Contact</p>
    <h1 className="text-3xl font-black">We’re here to help.</h1>
    <p className="leading-7 text-slate-600">For questions about the Veltora Global website, product listings, affiliate disclosures or partnership enquiries, contact us by email.</p>
    <div className="rounded-2xl border bg-slate-50 p-5"><p className="text-sm font-semibold text-slate-500">General and partnership enquiries</p><a className="mt-2 inline-block break-all text-lg font-bold text-blue-700 underline" href="mailto:asifsikder188@gmail.com">asifsikder188@gmail.com</a></div>
    <p className="text-sm leading-7 text-slate-500">For an order, payment, shipment, return or refund, please contact the merchant directly using the contact information on the merchant’s order confirmation or receipt. The merchant is responsible for those services.</p>
  </article></main>;
}