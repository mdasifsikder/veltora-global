export const metadata = {
  title: 'Partner with Veltora Global',
  description: 'Explore affiliate and merchant partnership opportunities with Veltora Global.',
  alternates: { canonical: '/partners' },
  openGraph: {
    title: 'Partner with Veltora Global',
    description: 'Connect your products with shoppers through Veltora Global.',
    url: '/partners',
  },
};

const contact = 'asifsikder188@gmail.com';

export default function PartnersPage() {
  const subject = encodeURIComponent('Veltora Global — Affiliate Partnership Enquiry');
  const body = encodeURIComponent(
    'Hello Veltora Global,\n\nI would like to discuss a partnership.\n\nCompany / Brand:\nAffiliate network (if applicable):\nWebsite:\nTarget countries:\nProduct categories:\nProgramme application or publisher URL:\n\nPartnership contact name and role:\n\nThank you.'
  );

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100 sm:py-20">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm font-semibold text-cyan-300 hover:text-white">← Veltora Global</a>
        <section className="mt-12 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Partnerships</p>
          <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-6xl">Bring your products to a wider audience.</h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">Veltora Global is building an independent product-discovery experience that helps shoppers explore products and reach participating merchants. We welcome conversations with affiliate networks, brands and retailers.</p>
          <a href={`mailto:${contact}?subject=${subject}&body=${body}`} className="mt-8 inline-flex items-center rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 transition hover:bg-white">Discuss a partnership <span aria-hidden="true" className="ml-2">↗</span></a>
          <p className="mt-3 text-sm text-slate-400">No joining fee is requested by Veltora to submit an enquiry.</p>
        </section>

        <section className="mt-16 grid gap-5 md:grid-cols-3">
          {[
            ['Affiliate networks', 'We are interested in publisher programmes, product feeds, tracking links and reporting integrations.'],
            ['Brands and retailers', 'Discuss featuring eligible products, approved creative assets, product information and market availability.'],
            ['Regional partners', 'Help us understand local product demand, supported countries, language needs and relevant shopping categories.'],
          ].map(([title, description]) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-6">
              <h2 className="text-lg font-bold text-white">{title}</h2>
              <p className="mt-3 text-sm leading-7 text-slate-300">{description}</p>
            </article>
          ))}
        </section>

        <section className="mt-14 rounded-2xl border border-white/10 bg-white/[0.06] p-6 sm:p-8">
          <h2 className="text-2xl font-bold">How a partnership works</h2>
          <ol className="mt-6 grid gap-5 sm:grid-cols-2">
            <li><span className="text-sm font-bold text-cyan-300">01 — Enquiry</span><p className="mt-2 text-sm leading-7 text-slate-300">Share your programme, company website, product categories and eligible markets.</p></li>
            <li><span className="text-sm font-bold text-cyan-300">02 — Review</span><p className="mt-2 text-sm leading-7 text-slate-300">We review programme terms, publisher eligibility, product data and tracking requirements.</p></li>
            <li><span className="text-sm font-bold text-cyan-300">03 — Approval</span><p className="mt-2 text-sm leading-7 text-slate-300">Products are considered only after the relevant merchant or network approves the relationship and supplies valid tracking links.</p></li>
            <li><span className="text-sm font-bold text-cyan-300">04 — Measurement</span><p className="mt-2 text-sm leading-7 text-slate-300">Outbound referrals and reported conversions can be reviewed using the reporting available from the partner programme.</p></li>
          </ol>
        </section>

        <section className="mt-8 rounded-2xl border border-cyan-300/25 bg-cyan-300/10 p-6 sm:p-8">
          <h2 className="text-xl font-bold">A transparent publisher relationship</h2>
          <p className="mt-3 text-sm leading-7 text-slate-300">Veltora does not claim to own partner inventory or process merchant payments. Merchants remain responsible for checkout, order acceptance, fulfilment, delivery, returns and customer support. Product placement, tracking, commission rates and market access are subject to each programme’s approval and terms. We do not promise traffic volumes or sales figures.</p>
          <p className="mt-5 text-sm text-slate-300">Partnership contact: <a className="font-semibold text-cyan-300 underline" href={`mailto:${contact}`}>{contact}</a></p>
        </section>

        <footer className="mt-12 border-t border-white/10 pt-6 text-xs text-slate-500">Veltora Global · Independent product discovery · <a className="underline hover:text-white" href="/about">About</a> · <a className="underline hover:text-white" href="/contact">Contact</a> · <a className="underline hover:text-white" href="/privacy">Privacy</a></footer>
      </div>
    </main>
  );
}
