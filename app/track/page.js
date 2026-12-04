export const metadata = {
  title: 'Track a Seller Order',
  robots: { index: false, follow: false },
};

export default function TrackPage(){
 return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5"><section className="w-full max-w-lg rounded-3xl border bg-white p-8 text-center shadow-sm"><div className="mx-auto mb-4 w-fit rounded-2xl bg-indigo-50 p-4 text-indigo-700">↗</div><h1 className="text-2xl font-black">Track your purchase</h1><p className="mt-3 text-sm leading-7 text-slate-600">Veltora Global does not process orders or manage deliveries. If you purchased a product after visiting a partner seller, use the order confirmation email or receipt from that seller to track your shipment and contact their support team.</p><a href="/" className="mt-6 inline-block rounded-xl bg-slate-950 px-5 py-3 text-xs font-bold text-white">Back to Veltora</a></section></main>;
}
