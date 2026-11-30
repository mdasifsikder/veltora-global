export default function PoliciesPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white p-6 sm:p-10 rounded-2xl border space-y-8">
        <div className="flex justify-between items-center border-b pb-4">
          <h1 className="text-2xl font-black text-slate-900">Veltora Global — Store Policies</h1>
          <a href="/" className="text-xs bg-slate-900 text-white px-4 py-2 rounded-full font-bold">Back to Store</a>
        </div>

        <section id="shipping" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Worldwide Shipping Policy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Veltora Global ships to over 180 countries worldwide. Orders are processed within 24-48 hours at our global fulfillment centers. Standard insured international delivery takes 6-12 business days with full tracking.
          </p>
        </section>

        <section id="refund" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. 30-Day Refund & Return Policy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            We stand behind every product. If your item arrives damaged, defective, or not as described, you are eligible for a 100% full refund or free replacement within 30 days of delivery.
          </p>
        </section>

        <section id="privacy" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Privacy & Data Protection Policy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your privacy is protected under international GDPR & CCPA standards. Customer information is encrypted via 256-bit SSL and used strictly for order fulfillment, shipping updates, and requested offers.
          </p>
        </section>

        <section id="terms" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">4. Terms of Service & Contact</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            By placing an order on Veltora Global, you agree to our transparent pricing and fulfillment terms. For 24/7 customer support, reach us at support@veltora.global.
          </p>
        </section>
      </div>
    </div>
  );
}
