import ProductUpdatesSignup from '../../components/ProductUpdatesSignup';

export const metadata = {
  title: 'Product Updates | Veltora Global',
  description: 'Optionally subscribe to verified Veltora product and collection announcements.',
  robots: { index: false, follow: true },
};

export default function ProductUpdatesPage() {
  return (
    <main className="min-h-screen bg-[#fafaf9] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <a href="/" className="text-lg font-black tracking-tight">VELTORA<span className="text-blue-600">.</span><span className="ml-1 text-[10px] tracking-widest text-slate-400">GLOBAL</span></a>
          <a href="/" className="text-sm font-semibold text-slate-600 hover:text-blue-700">Back to discovery</a>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-5 py-12 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Optional marketing updates</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">Hear when new products arrive.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">Join only if you want Veltora to contact you about new product discoveries and collection updates. This is not a purchase form, does not create an order, and is never required to browse or buy. We will contact subscribers only after they verify their address and the unsubscribe process is active.</p>
      </section>
      <ProductUpdatesSignup />
      <footer className="bg-slate-950 px-5 py-8 text-center text-xs text-slate-400"><a href="/" className="font-black tracking-widest text-white">VELTORA GLOBAL</a><div className="mt-3 flex justify-center gap-5"><a href="/privacy" className="underline">Privacy</a><a href="/terms" className="underline">Terms</a><a href="/contact" className="underline">Contact</a></div></footer>
    </main>
  );
}
