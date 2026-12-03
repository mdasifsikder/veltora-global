export default function PoliciesPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white p-6 sm:p-10 rounded-2xl border space-y-8">
        <div className="flex justify-between items-center border-b pb-4">
          <h1 className="text-2xl font-black text-slate-900">Veltora Global — Store Policies</h1>
          <a href="/" className="text-xs bg-slate-900 text-white px-4 py-2 rounded-full font-bold">Back to Store</a>
        </div>

        <section id="about" className="space-y-2 bg-slate-50 p-4 rounded-xl border">
          <h2 className="text-lg font-bold text-slate-900">About & Contact Support</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Veltora Global is an automated international marketplace connecting buyers in 180+ countries with
            verified global suppliers. Our AI-powered platform curates trending products around the clock,
            inspects supplier reliability, and calculates transparent pricing — so you always pay a fair,
            all-inclusive price with buyer protection on every order.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Need help? Our support team responds within 24 hours:
            <br />
            <b>Email:</b> <a href="mailto:support@veltora.global" className="text-indigo-600 underline">support@veltora.global</a>
            <br />
            <b>Order Support:</b> use the <a href="/track" className="text-indigo-600 underline">order tracker</a> with your receipt code (VLT-XXXXX).
          </p>
        </section>

        <section id="shipping" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Worldwide Shipping Policy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Veltora Global ships to over 180 countries worldwide. Orders are processed within 24-48 hours at our global fulfillment centers. Standard insured international delivery takes 6-12 business days with full tracking. Every shipment is insured against loss and damage in transit.
          </p>
        </section>

        <section id="refund" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. 30-Day Refund & Return Policy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            We stand behind every product. If your item arrives damaged, defective, or not as described, you are eligible for a 100% full refund or free replacement within 30 days of delivery — no questions asked. Refunds are issued to the original payment method within 5-10 business days.
          </p>
        </section>

        <section id="privacy" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Privacy & Data Protection Policy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your privacy is protected under international GDPR & CCPA standards. Customer information is encrypted via 256-bit SSL and used strictly for order fulfillment, shipping updates, and requested offers. We never sell your personal data to third parties.
          </p>
        </section>

        <section id="terms" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">4. Terms of Service</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            By placing an order on Veltora Global, you agree to our transparent pricing and fulfillment terms. Some listings may link to trusted affiliate partners; in that case you complete your purchase on the partner's platform under their buyer protections. All prices are displayed in your chosen currency and charged in USD at checkout.
          </p>
        </section>

        <section id="affiliate" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">5. Affiliate & Advertising Disclosure</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Veltora Global earns commissions on qualifying purchases made through partner links, and may display third-party advertisements (Google AdSense / Monetag). Advertisements are clearly labeled as "Sponsored" and never affect our 30-day buyer guarantee on direct purchases.
          </p>
        </section>
      </div>
    </div>
  );
}