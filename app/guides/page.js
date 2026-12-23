export const metadata = {
  title: 'Practical Online Shopping Guides',
  description: 'Independent, practical checklists for comparing products, evaluating sellers and shopping more safely online.',
  alternates: { canonical: '/guides' },
  openGraph: { url: '/guides' },
};

const guides = [
  {
    slug: 'product-research',
    title: 'How to evaluate a product listing',
    summary: 'A practical checklist for checking specifications, compatibility, total cost and the details that matter before buying.',
    label: 'Product research',
  },
  {
    slug: 'compare-sellers',
    title: 'How to compare online sellers',
    summary: 'Compare the complete purchase experience—not just the headline price—including delivery, returns and support.',
    label: 'Seller comparison',
  },
  {
    slug: 'shop-safely',
    title: 'A safer online shopping checklist',
    summary: 'Simple steps for checking retailer websites, protecting account details and keeping a clear record of a purchase.',
    label: 'Shopping safety',
  },
  {
    slug: 'windows-software-checklist',
    title: 'How to choose Windows utility software',
    summary: 'Check compatibility, licences, privacy, updates and support before installing or paying for a Windows tool.',
    label: 'Software buying',
  },
];

export default function GuidesPage() {
  return (
    <main className="min-h-screen bg-[#fafaf9] px-4 py-12 text-slate-900 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm font-bold text-blue-700">← Veltora Global</a>
        <header className="mt-8 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Veltora learning centre</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">Make more informed shopping decisions.</h1>
          <p className="mt-5 text-base leading-8 text-slate-600">
            Useful, independent checklists for researching products, comparing sellers and understanding an online purchase.
            These guides are general information—not a substitute for the seller’s current product details, policies or terms.
          </p>
        </header>
        <section aria-label="Shopping guides" className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {guides.map((guide) => (
            <article key={guide.slug} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">{guide.label}</p>
              <h2 className="mt-3 text-xl font-extrabold leading-snug">{guide.title}</h2>
              <p className="mt-3 flex-1 text-sm leading-7 text-slate-600">{guide.summary}</p>
              <a href={'/guides/' + guide.slug} className="mt-6 inline-flex items-center font-bold text-blue-700 hover:text-blue-900">
                Read guide <span aria-hidden="true" className="ml-2">→</span>
              </a>
            </article>
          ))}
        </section>
        <p className="mt-10 rounded-xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600">
          Veltora Global is a product discovery and referral website. Purchases are completed with the relevant seller.
          Product availability, final pricing, payment, delivery, returns and customer support are controlled by that seller.
        </p>
      </div>
    </main>
  );
}
