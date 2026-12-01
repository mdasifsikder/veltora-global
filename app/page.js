'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, X, Sparkles, Package,
  Star, Trash2, CheckCircle2, Search, Camera, CreditCard
} from 'lucide-react';

const CATS = [
  'All',
  'Fashion & Shirts',
  'Tech Gadgets',
  'Watches & Luxury',
  'Home & Lifestyle'
];

const getProductImg = (p) => {
  const title = (p.title || 'Veltora Item').slice(0, 20);
  const cat = (p.category || 'Trending').slice(0, 18);
  const svg = `<svg xmlns="http://w3.org" width="600" height="400" viewBox="0 0 600 400"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="600" height="400" fill="url(#bg)"/><circle cx="300" cy="155" r="55" fill="#fbbf24" opacity="0.25"/><text x="300" y="172" font-size="48" text-anchor="middle">✨</text><text x="300" y="245" fill="#ffffff" font-family="sans-serif" font-size="24" font-weight="bold" text-anchor="middle">${title}</text><text x="300" y="280" fill="#fbbf24" font-family="sans-serif" font-size="15" font-weight="bold" text-anchor="middle">${cat}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const INIT_PRODUCTS = [
  {
    id: '1',
    title: 'ChronoApex Titanium Smart Watch',
    description: 'AMOLED display, 14-day battery, waterproof smartwatch.',
    category: 'Watches & Luxury',
    selling_price: 59.99
  },
  {
    id: '2',
    title: 'Milanese Oxford Slim-Fit Shirt',
    description: 'Wrinkle-free 100% long-staple cotton tailored shirt.',
    category: 'Fashion & Shirts',
    selling_price: 29.99
  },
  {
    id: '3',
    title: 'LuminaBeam Mini 4K Projector',
    description: 'Portable 120-inch smart cinema projector with Wi-Fi.',
    category: 'Tech Gadgets',
    selling_price: 69.99
  },
  {
    id: '4',
    title: 'AuraFloat Magnetic Moon Lamp',
    description: '3D levitating lunar LED desk lamp with touch control.',
    category: 'Home & Lifestyle',
    selling_price: 44.99
  }
];
export default function HomePage() {
  const [items, setItems] = useState(INIT_PRODUCTS);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cust, setCust] = useState({
    name: '',
    email: '',
    country: '',
    address: '',
    payment: 'Payoneer / Global Card'
  });
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setItems(data);
        }
      });
  }, []);

  const list = items.filter((p) => {
    const matchCat = cat === 'All' || p.category === cat;
    const matchQ = !q || (p.title || '').toLowerCase().includes(q.toLowerCase());
    return matchCat && matchQ;
  });

  const handleSearch = (e) => {
    e.preventDefault();
  };

  const handleImageSearch = (e) => {
    const file = e.target.files && e.target.files.item(0);
    if (!file) return;
    setSearching(true);
    setTimeout(() => {
      const cleanName = file.name.split('.').shift().replace(/[-_]/g, ' ');
      setQ(cleanName);
      setSearching(false);
    }, 900);
  };

  const buyProduct = (p) => {
    setCart([...cart, p]);
    setCartOpen(true);
  };

  const removeCart = (idx) => {
    setCart(cart.filter((_, i) => i !== idx));
  };

  const total = cart.reduce((acc, item) => acc + Number(item.selling_price || 0), 0);

  const submitOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    for (const p of cart) {
      await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: p, customer: cust })
      });
    }
    setReceipt({
      code: 'VLT-' + Math.floor(10000 + Math.random() * 90000),
      total: total.toFixed(2)
    });
    setCart([]);
  };
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-40 shadow-md">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <span
            onClick={() => { setCat('All'); setQ(''); }}
            className="font-black text-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="text-amber-400 w-5 h-5" />
            VELTORA <span className="text-amber-400">GLOBAL</span>
          </span>
          <div className="flex gap-2">
            <a
              href="/track"
              className="bg-slate-800 px-3 py-1 rounded-full text-xs flex items-center gap-1"
            >
              <Package className="w-3.5 h-3.5 text-amber-400" /> Track
            </a>
            <button
              onClick={() => setCartOpen(true)}
              className="bg-indigo-600 px-3 py-1 rounded-full text-xs flex items-center gap-1 font-bold"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> ({cart.length})
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSearch}
          className="max-w-5xl mx-auto mt-3 flex items-center bg-slate-800 rounded-full p-1 pl-4"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search or upload photo..."
            className="flex-1 bg-transparent text-xs text-white outline-none"
          />
          <label className="cursor-pointer bg-slate-700 p-1.5 rounded-full mr-1">
            <Camera className="w-4 h-4 text-amber-400" />
            <input
              type="file"
              accept="image/*"
              onChange={handleImageSearch}
              className="hidden"
            />
          </label>
          <button
            type="submit"
            className="bg-indigo-600 text-white px-3 py-1 rounded-full text-xs flex items-center gap-1 font-bold"
          >
            <Search className="w-3.5 h-3.5" /> Search
          </button>
        </form>

        <div className="max-w-5xl mx-auto flex gap-2 overflow-x-auto mt-3 pb-1">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap font-bold ${
                cat === c ? 'bg-amber-400 text-black' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 flex-1 w-full">
        <div className="mb-4 bg-white border rounded-xl p-3 shadow-sm">
          <span className="text-[10px] text-slate-400 block mb-1">Sponsored</span>
          <div className="bg-slate-900 text-white rounded-lg p-3 text-center text-xs">
            Veltora Ad Monetization Slot (AdSense / Monetag Ready)
          </div>
        </div>

        {searching ? (
          <div className="bg-white border rounded-xl p-8 text-center">
            <p className="font-bold text-indigo-600 text-sm animate-pulse">
              AI Scanning Product Image...
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {list.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border shadow-sm overflow-hidden flex flex-col"
              >
                <div className="relative">
                  <img
                    src={getProductImg(p)}
                    alt={p.title}
                    className="w-full h-48 object-cover bg-slate-100"
                  />
                  <span className="absolute top-2 left-2 bg-slate-900/80 text-white text-[10px] px-2 py-0.5 rounded-full">
                    {p.category || 'Trending'}
                  </span>
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1 text-amber-400 text-xs mb-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <span className="text-slate-400 text-[10px] ml-1">(4.9)</span>
                    </div>
                    <h2 className="font-bold text-sm text-slate-900">{p.title}</h2>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {p.description}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t flex justify-between items-center">
                    <span className="font-black text-base text-slate-900">
                      ${Number(p.selling_price).toFixed(2)}
                    </span>
                    <button
                      onClick={() => buyProduct(p)}
                      className="bg-slate-900 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> Buy Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
          {cartOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setCartOpen(false)}
              className="absolute right-3 top-3 text-slate-400"
            >
              <X className="w-5 h-5" />
            </button>
            {receipt ? (
              <div className="text-center space-y-2 py-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h3 className="font-black">Order Confirmed!</h3>
                <p className="text-xs bg-slate-100 p-2 rounded">
                  Tracking Code: <b>{receipt.code}</b>
                </p>
                <p className="text-xs">Total Paid: ${receipt.total}</p>
                <a
                  href="/track"
                  className="inline-block bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold"
                >
                  Track Order →
                </a>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-black text-sm">Shopping Cart ({cart.length})</h3>
                {cart.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center text-xs border-b pb-2"
                  >
                    <span className="font-medium">{item.title}</span>
                    <div className="flex gap-2 items-center">
                      <b>${item.selling_price}</b>
                      <button onClick={() => removeCart(idx)}>
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
                {cart.length > 0 && (
                  <form onSubmit={submitOrder} className="space-y-2 pt-2">
                    <input
                      required
                      placeholder="Full Name"
                      className="w-full border p-2 rounded text-xs"
                      onChange={(e) => setCust({ ...cust, name: e.target.value })}
                    />
                    <input
                      required
                      type="email"
                      placeholder="Email Address"
                      className="w-full border p-2 rounded text-xs"
                      onChange={(e) => setCust({ ...cust, email: e.target.value })}
                    />
                    <input
                      required
                      placeholder="Country"
                      className="w-full border p-2 rounded text-xs"
                      onChange={(e) => setCust({ ...cust, country: e.target.value })}
                    />
                    <input
                      required
                      placeholder="Full Shipping Address"
                      className="w-full border p-2 rounded text-xs"
                      onChange={(e) => setCust({ ...cust, address: e.target.value })}
                    />
                    <div className="border p-2 rounded text-xs bg-slate-50 flex items-center justify-between">
                      <span className="flex items-center gap-1 font-bold text-slate-700">
                        <CreditCard className="w-3.5 h-3.5 text-indigo-600" /> Payment
                      </span>
                      <select
                        className="bg-transparent font-bold text-indigo-600 outline-none"
                        onChange={(e) => setCust({ ...cust, payment: e.target.value })}
                      >
                        <option>Payoneer / Global Card</option>
                        <option>Apple Pay / Google Pay</option>
                        <option>Crypto / USDT</option>
                      </select>
                    </div>
                    <button className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-bold text-xs shadow">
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
                        
