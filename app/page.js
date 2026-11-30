'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, Play, X, Sparkles, Package, Search
} from 'lucide-react';

const CATS = ['All', 'Fashion & Shirts', 'Tech Gadgets', 'Home'];
const INIT = [
  {
    id: '1',
    title: 'Luxury Cotton Slim Shirt',
    description: 'Wrinkle-free Italian weave cotton shirt.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 24.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  },
  {
    id: '2',
    title: 'Smart Neck Massager Pro',
    description: 'Cordless heated deep-tissue relief.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 34.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  },
  {
    id: '3',
    title: 'Mini 4K Pocket Projector',
    description: '120-inch smart cinema anywhere.',
    category: 'Tech Gadgets',
    supplier_price: 45,
    selling_price: 64.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  }
];

export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [vid, setVid] = useState(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackEmail, setTrackEmail] = useState('');
  const [myOrders, setMyOrders] = useState([]);
  const [cust, setCust] = useState({
    name: '', email: '', country: '', address: ''
  });
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    supabase.from('products').select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data?.length) setItems([...data, ...INIT]);
      });
  }, []);

  const list = items.filter(
    (p) => (cat === 'All' || p.category === cat) &&
           (!q || p.title.toLowerCase().includes(q.toLowerCase()))
  );

  async function doOrder(e) {
    e.preventDefault();
    const orderCode = 'VLT-' + Math.floor(1000 + Math.random() * 9000);
    const r = await fetch('/api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: sel, customer: cust })
    });
    if (r.ok) {
      setReceipt({
        code: orderCode,
        item: sel.title,
        price: sel.selling_price,
        email: cust.email
      });
    }
  }

  async function checkTrack(e) {
    e.preventDefault();
    const { data } = await supabase.from('orders')
      .select('*')
      .eq('customer_email', trackEmail.trim())
      .order('created_at', { ascending: false });
    setMyOrders(data || []);
  }
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span onClick={() => { setCat('All'); setQ(''); }}
            className="cursor-pointer font-black text-lg flex items-center gap-1.5">
            <Sparkles className="text-amber-400 w-5 h-5" />
            VELTORA GLOBAL
          </span>
          <button onClick={() => setTrackOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1">
            <Package className="w-3.5 h-3.5" /> Track Order
          </button>
        </div>
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto pt-3">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                cat === c ? 'bg-amber-400 text-black' : 'bg-slate-800'
              }`}>
              {c}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 flex-1 w-full">
        <div className="mb-5 bg-white border rounded-xl p-3 text-center">
          <span className="text-[10px] text-slate-400 block">SPONSORED AD SLOT</span>
          <div className="bg-slate-900 text-white rounded-lg py-2 text-xs font-bold mt-1">
            Veltora Ad Monetization Slot (AdSense / Monetag Ready)
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {list.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl border overflow-hidden flex flex-col">
              <div className="relative">
                <img src={p.image_url} alt={p.title} className="w-full h-52 object-cover" />
                {p.video_url && (
                  <button onClick={() => setVid(p.video_url)}
                    className="absolute bottom-2 left-2 bg-black/75 text-white px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <Play className="w-3 h-3 fill-white" /> Watch Video
                  </button>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h2 className="font-bold text-base">{p.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t flex justify-between items-center">
                  <span className="text-lg font-black">${p.selling_price}</span>
                  <button onClick={() => { setSel(p); setReceipt(null); }}
                    className="bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1">
                    <ShoppingBag className="w-3.5 h-3.5" /> Buy Now
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {vid && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl max-w-md w-full p-3 relative">
            <button onClick={() => setVid(null)} className="text-white mb-2 flex items-center gap-1 text-xs">
              <X className="w-4 h-4" /> Close Video
            </button>
            <video src={vid} controls autoPlay className="w-full rounded-xl" />
          </div>
        </div>
      )}

      {sel && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 relative">
            <button onClick={() => setSel(null)} className="absolute top-3 right-3">
              <X className="w-5 h-5" />
            </button>
            {receipt ? (
              <div className="text-center space-y-2 py-4">
                <p className="text-emerald-600 font-black text-lg">Order Confirmed!</p>
                <p className="text-xs bg-slate-100 p-2 rounded font-mono">Order ID: {receipt.code}</p>
                <p className="text-xs text-slate-600">Item: {receipt.item} (${receipt.price})</p>
                <p className="text-[11px] text-slate-500">Use "Track Order" at top with {receipt.email} anytime.</p>
              </div>
            ) : (
              <form onSubmit={doOrder} className="space-y-2.5">
                <h3 className="font-bold text-sm">Checkout — ${sel.selling_price}</h3>
                <input required placeholder="Full Name" className="w-full border rounded-lg p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, name: e.target.value })} />
                <input required type="email" placeholder="Email Address" className="w-full border rounded-lg p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                <input required placeholder="Country" className="w-full border rounded-lg p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, country: e.target.value })} />
                <input required placeholder="Shipping Address" className="w-full border rounded-lg p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, address: e.target.value })} />
                <button type="submit" className="w-full bg-emerald-600 text-white font-bold py-2.5 rounded-lg text-xs">
                  Complete Order
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {trackOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 relative space-y-3">
            <button onClick={() => setTrackOpen(false)} className="absolute top-3 right-3">
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-bold text-base">Live Parcel Tracking</h3>
            <form onSubmit={checkTrack} className="flex gap-2">
              <input required type="email" placeholder="Enter your order email..."
                className="flex-1 border rounded-lg p-2 text-xs"
                value={trackEmail} onChange={(e) => setTrackEmail(e.target.value)} />
              <button className="bg-slate-900 text-white px-3 rounded-lg text-xs font-bold">Track</button>
            </form>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {myOrders.length === 0 ? (
                <p className="text-xs text-slate-400">Enter your email above to see live shipping status.</p>
              ) : myOrders.map((o) => (
                <div key={o.id} className="border rounded-lg p-2.5 text-xs bg-slate-50">
                  <p className="font-bold">Status: <span className="text-emerald-600">{o.status || 'Dispatched to Global Hub'}</span></p>
                  <p className="text-slate-500">Destination: {o.shipping_address}</p>
                  <p className="text-slate-400 text-[10px]">Paid: ${o.total_paid}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
