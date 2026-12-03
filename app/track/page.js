'use client';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import AdBanner from '../../components/AdBanner';
import { Package, Globe2 } from 'lucide-react';

export default function TrackOrderPage() {
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState(null);
  const [loading, setLoading] = useState(false);

  const checkOrder = async (e) => {
    e.preventDefault();
    setLoading(true);
    setOrders(null);
    const clean = query.trim();
    const { data } = await supabase
      .from('orders')
      .select('*')
      .ilike('customer_email', `%${clean}%`)
      .order('created_at', { ascending: false });
    setOrders(data || []);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 flex flex-col items-center justify-center">
      <div className="max-w-md w-full bg-white p-6 rounded-2xl border shadow-sm space-y-4">
        <div className="flex justify-between items-center border-b pb-3">
          <div>
            <h1 className="text-lg font-black text-slate-900">Global Shipment Tracker</h1>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Globe2 className="w-3 h-3 text-emerald-600" /> Insured worldwide courier tracking
            </p>
          </div>
          <a href="/" className="text-xs bg-slate-900 text-white px-3.5 py-1.5 rounded-full font-bold">Store</a>
        </div>

        <form onSubmit={checkOrder} className="space-y-2">
          <input
            required
            type="email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter your order email address..."
            className="w-full border p-2.5 rounded-lg text-xs outline-none focus:border-indigo-600"
          />
          <button className="w-full bg-indigo-600 text-white py-2.5 rounded-lg text-xs font-bold">
            {loading ? 'Fetching Supplier Data...' : 'Track My Package'}
          </button>
        </form>

        {orders && (
          <div className="space-y-2.5 pt-2">
            {orders.length === 0 ? (
              <p className="text-xs text-red-500 text-center bg-red-50 p-2.5 rounded-lg">
                No shipment found for this email.
              </p>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="border p-3.5 rounded-xl text-xs bg-slate-50 space-y-1.5">
                  <div className="flex justify-between items-center font-bold">
                    <span className="text-slate-900">Order #{o.id}{o.product_title ? ` — ${o.product_title}` : ''}</span>
                    <span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full text-[10px]">
                      {o.status || 'Dispatched to Supplier'}
                    </span>
                  </div>
                  <p className="text-slate-600">Destination: {o.shipping_address}</p>
                  <p className="font-bold text-slate-800">Amount Paid: ${Number(o.total_paid).toFixed(2)}</p>
                  {o.tracking_code && (
                    <div className="pt-1 border-t flex justify-between items-center">
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Package className="w-3 h-3 text-slate-400" /> Tracking: <b>{o.tracking_code}</b>
                      </span>
                      <a
                        href={`https://www.17track.net/en/track?nums=${encodeURIComponent(o.tracking_code)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 font-bold underline text-[11px]"
                      >
                        Live Map →
                      </a>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        <AdBanner slot="track-page" className="pt-2 border-t" label="Sponsored" />
      </div>
    </div>
  );
}