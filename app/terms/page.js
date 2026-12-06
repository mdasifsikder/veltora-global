export const metadata = {
  title: 'Terms of Use',
  description: 'Terms for using the Veltora Global website.',
  alternates: { canonical: '/terms' },
  openGraph: { url: '/terms' },
};

export default function TermsPage() {
  return <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-800"><article className="mx-auto max-w-3xl space-y-6 rounded-3xl border bg-white p-6 sm:p-10">
    <a href="/" className="text-sm font-bold text-blue-700">← Veltora Global</a>
    <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Terms</p>
    <h1 className="text-3xl font-black">Terms of Use</h1>
    <p className="text-sm text-slate-500">Last updated: December 6, 2026</p>
    <p className="leading-7 text-slate-600">By accessing Veltora Global, you agree to use this website lawfully and not to interfere with its operation, misuse its content or attempt unauthorized access.</p>
    <h2 className="text-lg font-bold">Product information</h2>
    <p className="leading-7 text-slate-600">Product descriptions, images, prices, availability and seller terms may change. Information shown on a merchant’s website at the time of purchase controls. Veltora does not guarantee product availability, pricing, delivery, quality or suitability.</p>
    <h2 className="text-lg font-bold">Third-party merchants and affiliate links</h2>
    <p className="leading-7 text-slate-600">Veltora is a product discovery and referral website, not the seller of products listed by third parties. Some links may be affiliate links through which Veltora may earn a commission on qualifying purchases. The merchant is responsible for checkout, payment, taxes, shipping, fulfilment, customer support, returns, refunds and warranties.</p>
    <h2 className="text-lg font-bold">Intellectual property</h2>
    <p className="leading-7 text-slate-600">Website text, design and branding are provided for the operation of Veltora Global. Third-party product names, trademarks and images belong to their respective owners and are used only where authorized or otherwise permitted.</p>
    <h2 className="text-lg font-bold">Limitation and changes</h2>
    <p className="leading-7 text-slate-600">The website is provided on an “as available” basis. To the extent permitted by applicable law, Veltora is not responsible for third-party merchant services or interruptions beyond its reasonable control. These terms may be updated by posting a revised version here.</p>
    <h2 className="text-lg font-bold">Contact</h2>
    <p className="leading-7 text-slate-600">Questions about these terms can be sent to <a className="font-semibold text-blue-700 underline" href="mailto:asifsikder188@gmail.com">asifsikder188@gmail.com</a>.</p>
  </article></main>;
}