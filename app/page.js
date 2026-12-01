'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, X, Sparkles, Package,
  Trash2, CheckCircle2, Search, Camera
} from 'lucide-react';

const CATS = [
  'All', 'Fashion & Shirts', 'Tech Gadgets',
  'Watches & Luxury', 'Home & Lifestyle'
];

const getBanner = (p) => {
  const title = (p.title || 'Veltora Product').replace(/[&<>'"]/g, '').slice(0, 26);
  const cat = (p.category || 'GLOBAL STORE').replace(/[&<>'"]/g, '').toUpperCase();
  const svg = `<svg xmlns="http://w3.org" width="600" height="360" viewBox="0 0 600 360"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#312e81"/></linearGradient></defs><rect width="600" height="360" fill="url(#bg)"/><circle cx="300" cy="145" r="55" fill="#f59e0b" opacity="0.18"/><text x="300" y="162" font-size="48" text-anchor="middle">✨</text><text x="300" y="235" fill="#ffffff" font-family="Arial,sans-serif" font-size="22" font-weight="bold" text-anchor="middle">${title}</text><text x="300" y="270" fill="#fbbf24" font-family="Arial,sans-serif" font-size="13" font-weight="bold" text-anchor="middle">${cat}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const INIT = [
  { id: '1', title: 'Verve Fit Smart Watch', description: 'AMOLED display, Bluetooth calling & 14-day battery.', category: 'Watches & Luxury', selling_price: 59.99 },
  { id: '2', title: 'Milanese Slim-Fit Shirt', description: 'Wrinkle-free 100% cotton tailored luxury shirt.', category: 'Fashion & Shirts', selling_price: 29.99 },
  { id: '3', title: 'LuminaBeam Mini Projector', description: 'Portable 4K smart home cinema with Wi-Fi.', category: 'Tech Gadgets', selling_price: 69.99 },
  { id: '4', title: 'AuraFloat Moon Lamp', description: '3D levitating magnetic LED desk lamp.', category: 'Home & Lifestyle', selling_price: 44.99 }
];
export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cust, setCust] = useState({ name: '', email: '', country: '', address: '' });
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    supabase.from('products').select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) setItems(data);
      });
  }, []);

  const list = items.filter((p) => {
    const okCat = cat === 'All' || p.category === cat;
    const okQ = !q || (p.title || '').toLowerCase().includes(q.toLowerCase());
    return okCat && okQ;
  });

  const total = cart.reduce((s, x) => s + Number(x.selling_price || 0), 0);

  const submitOrder = async (e) => {
    e.preventDefault();
    if (!cart.length) return;
    for (const p of cart) {
      await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: p, customer: cust })
      });
    }
    setReceipt({ code: 'VLT-' + Math.floor(10000 + Math.random() * 90000), total: total.toFixed(2) });
    setCart([]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <span onClick={() => { setCat('All'); setQ(''); }} className="font-black text-lg flex items-center gap-1.5 cursor-pointer">
            <Sparkles className="text-amber-400 w-5 h-5" />
            VELTORA <span className="text-amber-400">GLOBAL</span>
          </span>
          <div className="flex gap-2">
            <a href="/track" className="bg-slate-800 px-3 py-1 rounded-full text-xs flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-amber-400" /> Track
            </a>
            <button onClick={() => setCartOpen(true)} className="bg-indigo-600 px-3 py-1 rounded-full text-xs flex items-center gap-1">
              <ShoppingBag className="w-3.5 h-3.5" /> ({cart.length})
            </button>
          </div>
        </div>
        <div className="max-w-5xl mx-auto mt-3 flex items-center bg-slate-800 rounded-full p-1 pl-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="flex-1 bg-transparent text-xs text-white outline-none" />
          <label className="cursor-pointer bg-slate-700 p-1.5 rounded-full mr-1">
            <Camera className="w-4 h-4" />
            <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files && e.target.files.item(0); if (f) setQ(f.name.split('.').shift()); }} className="hidden" />
          </label>
          <span className="bg-indigo-600 text-white px-3 py-1 rounded-full text-xs flex items-center gap-1">
            <Search className="w-3.5 h-3.5" /> Search
          </span>
        </div>
        <div className="max-w-5xl mx-auto flex gap-2 overflow-x-auto mt-3 pb-1">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap font-bold ${cat === c ? 'bg-amber-400 text-black' : 'bg-slate-800 text-slate-300'}`}>
              {c}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 flex-1 w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {list.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border overflow-hidden flex flex-col shadow-sm">
              <img src={getBanner(p)} alt={p.title} className="w-full h-44 object-cover" />
              <div className="p-3 flex-1 flex flex-col justify-between">
                <div>
                  <h2 className="font-bold text-sm">{p.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                </div>
                <div className="mt-3 pt-2 border-t flex justify-between items-center">
                  <span className="font-black text-indigo-700">${Number(p.selling_price).toFixed(2)}</span>
                  <button onClick={() => { setCart([...cart, p]); setCartOpen(true); }} className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs flex items-center gap-1">
                    <ShoppingBag className="w-3 h-3" /> Buy
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {cartOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 relative">
            <button onClick={() => setCartOpen(false)} className="absolute right-3 top-3 text-slate-400">
              <X className="w-5 h-5" />
            </button>
            {receipt ? (
              <div className="text-center space-y-2 py-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h3 className="font-black">Order Confirmed!</h3>
                <p className="text-xs bg-slate-100 p-2 rounded">Tracking Code: <b>{receipt.code}</b></p>
                <p className="text-xs">Total: ${receipt.total}</p>
                <a href="/track" className="inline-block bg-slate-900 text-white px-4 py-2 rounded-lg text-xs">Track Order →</a>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-black text-sm">Cart ({cart.length})</h3>
                {cart.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs border-b pb-2">
                    <span>{item.title}</span>
                    <div className="flex gap-2">
                      <b>${item.selling_price}</b>
                      <button onClick={() => setCart(cart.filter((_, i) => i !== idx))}>
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
                {cart.length > 0 && (
                  <form onSubmit={submitOrder} className="space-y-2">
                    <input required placeholder="Full Name" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, name: e.target.value })} />
                    <input required type="email" placeholder="Email" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                    <input required placeholder="Country" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, country: e.target.value })} />
                    <input required placeholder="Address" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, address: e.target.value })} />
                    <button className="w-full bg-emerald-600 text-white py-2 rounded-lg font-bold text-xs">
                      Complete Order • ${total.toFixed(2)}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="bg-slate-900 text-slate-400 text-xs p-4 mt-8">
        <div className="max-w-5xl mx-auto flex flex-wrap justify-between gap-2">
          <span className="font-black text-white">VELTORA GLOBAL</span>
          <div className="flex flex-wrap gap-3">
            <a href="/track">Track Order</a>
            <a href="/policies#shipping">Shipping</a>
            <a href="/policies#refund">Refund</a>
            <a href="/policies#privacy">Privacy</a>
            <a href="/policies#terms">Terms</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
