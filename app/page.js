'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, Play, X, Sparkles, Package,
  Star, Plus, Trash2, CheckCircle2, Search, Camera
} from 'lucide-react';

const makeImg = (label, bg) =>
  `data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='600' height='600'><rect width='100%25' height='100%25' fill='${bg}'/><text x='50%25' y='48%25' font-family='sans-serif' font-size='32' font-weight='bold' fill='%23ffffff' text-anchor='middle'>${label}</text><text x='50%25' y='56%25' font-family='sans-serif' font-size='18' fill='%23fbbf24' text-anchor='middle'>VELTORA GLOBAL • IN STOCK</text></svg>`;

          const CATS = ['All', 'Fashion & Shirts', 'Tech Gadgets', 'Watches & Luxury', 'Home & Lifestyle', 'Software & AI'];
const INIT = [
  {
    id: '1',
    title: 'Milanese Oxford Slim-Fit Shirt',
    description: 'Wrinkle-free 100% long-staple cotton dress shirt.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 29.99,
    image_url: 'https://dummyimage.com'
  },
  {
    id: '2',
    title: 'ThermaPulse Smart Neck Massager',
    description: 'Cordless heated deep-tissue shiatsu relief gadget.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 39.99,
    image_url: 'https://dummyimage.com'
  },
  {
    id: '3',
    title: 'LuminaBeam Mini 4K Projector',
    description: 'Portable 120-inch smart cinema for phones & laptops.',
    category: 'Tech Gadgets',
    supplier_price: 45,
    selling_price: 69.99,
    image_url: 'https://dummyimage.com'
  },
  {
    id: '4',
    title: 'ChronoApex Titanium Smart Watch',
    description: 'AMOLED display, 14-day battery, waterproof global edition.',
    category: 'Watches & Luxury',
    supplier_price: 35,
    selling_price: 59.99,
    image_url: 'https://dummyimage.com'
  },
  {
    id: '5',
    title: 'AuraFloat Magnetic Moon Lamp',
    description: '3D levitating lunar lamp with wireless charging base.',
    category: 'Home & Lifestyle',
    supplier_price: 28,
    selling_price: 44.99,
    image_url: 'https://dummyimage.com'
  },
  {
    id: '6',
    title: 'AutoPilot AI Content Suite Pro',
    description: 'All-in-one AI video, copywriting & SEO automation license.',
    category: 'Software & AI',
    supplier_price: 30,
    selling_price: 49.99,
    image_url: 'https://dummyimage.com'
  }
];

          export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [vid, setVid] = useState(null);
  const [cust, setCust] = useState({ name: '', email: '', country: '', address: '' });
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

  async function handleTextSearch(e) {
    e.preventDefault();
    if (!q.trim() || list.length > 0) return;
    setSearching(true);
    const r = await fetch('/api/smart-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q })
    });
    const d = await r.json();
    if (d.products?.length) setItems((prev) => [...d.products, ...prev]);
    setSearching(false);
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSearching(true);
    setQ('Photo Match');
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',');
      const r = await fetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type })
      });
      const d = await r.json();
      if (d.products?.length) {
        setItems((prev) => [...d.products, ...prev]);
        setQ('');
        setCat('All');
      }
      setSearching(false);
    };
    reader.readAsDataURL(file);
  }

  function addToCart(p) {
    setCart((prev) => [...prev, p]);
    setCartOpen(true);
  }

  function removeFromCart(idx) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  const total = cart.reduce((s, p) => s + Number(p.selling_price || 0), 0);

  async function checkoutCart(e) {
    e.preventDefault();
    if (!cart.length) return;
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
  }
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <span onClick={() => { setCat('All'); setQ(''); }}
            className="font-black text-lg flex items-center gap-1">
            <Sparkles className="text-amber-400 w-5 h-5" />
            VELTORA <span className="text-amber-400">GLOBAL</span>
          </span>
          <div className="flex gap-2">
            <a href="/track"
              className="bg-slate-800 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-amber-400" /> Track
            </a>
            <button onClick={() => { setCartOpen(true); setReceipt(null); }}
              className="bg-indigo-600 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1">
              <ShoppingBag className="w-3.5 h-3.5" /> ({cart.length})
            </button>
          </div>
        </div>

        <form onSubmit={handleTextSearch}
          className="max-w-5xl mx-auto mt-3 flex items-center bg-slate-800 rounded-full px-3 py-1.5 gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search or upload photo..."
            className="flex-1 bg-transparent text-xs text-white focus:outline-none" />
          <label className="cursor-pointer bg-slate-700 p-1.5 rounded-full text-amber-400">
            <Camera className="w-4 h-4" />
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
          <button type="submit"
            className="bg-indigo-600 text-white px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1">
            <Search className="w-3.5 h-3.5" /> Search
          </button>
        </form>

        <div className="max-w-5xl mx-auto flex gap-2 overflow-x-auto pt-3">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                cat === c ? 'bg-amber-400 text-black' : 'bg-slate-800'
              }`}>
              {c}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 flex-1 w-full">
        <div className="mb-4 bg-white border rounded-xl p-3 text-center">
          <span className="text-[10px] text-slate-400 block">SPONSORED AD</span>
          <div className="bg-slate-900 text-white rounded-lg py-2 text-xs font-bold mt-1">
            Veltora Ad Monetization Slot (AdSense / Monetag Ready)
          </div>
        </div>

        {searching ? (
          <div className="bg-white border rounded-xl p-8 text-center">
            <p className="font-bold text-indigo-600 text-sm">AI Searching Global Suppliers...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {list.map((p) => (
              <div key={p.id} className="bg-white rounded-xl border overflow-hidden flex flex-col">
                <div className="relative">
                  <div className="w-full h-44 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-800 flex flex-col items-center justify-center p-4 text-center">
  <span className="text-[10px] font-bold tracking-widest text-amber-400 uppercase mb-1">{p.category}</span>
  <span className="text-white font-black text-base leading-snug">{p.title}</span>
</div>
                  {p.video_url && (
                    <button onClick={() => setVid(p.video_url)}
                      className="absolute bottom-2 left-2 bg-black/80 text-white px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1">
                      <Play className="w-3 h-3 fill-white" /> Video
                    </button>
                  )}
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="font-bold text-sm">{p.title}</h2>
                    <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                  </div>
                  <div className="mt-3 pt-2 border-t flex justify-between items-center">
                    <span className="font-black">${Number(p.selling_price).toFixed(2)}</span>
                    <button onClick={() => addToCart(p)}
                      className="bg-slate-900 text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1">
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      {vid && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl max-w-md w-full p-3">
            <button onClick={() => setVid(null)} className="text-white mb-2 flex items-center gap-1 text-xs">
              <X className="w-4 h-4" /> Close
            </button>
            <video src={vid} controls autoPlay className="w-full rounded-lg" />
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 relative">
            <button onClick={() => setCartOpen(false)} className="absolute top-3 right-3">
              <X className="w-5 h-5" />
            </button>
            {receipt ? (
              <div className="text-center space-y-2 py-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h3 className="font-black">Order Confirmed!</h3>
                <p className="text-xs bg-slate-100 p-2 rounded">ID: {receipt.code}</p>
                <p className="text-xs">Total: ${receipt.total}</p>
                <a href="/track" className="inline-block bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-bold">
                  Track Order →
                </a>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-black text-sm">Cart ({cart.length})</h3>
                {cart.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-xs bg-slate-50 p-2 rounded">
                    <span>{item.title}</span>
                    <div className="flex gap-2">
                      <b>${item.selling_price}</b>
                      <button onClick={() => removeFromCart(idx)} className="text-red-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {cart.length > 0 && (
                  <form onSubmit={checkoutCart} className="space-y-2 pt-2 border-t">
                    <input required placeholder="Full Name" className="w-full border rounded p-2 text-xs"
                      onChange={(e) => setCust({ ...cust, name: e.target.value })} />
                    <input required type="email" placeholder="Email" className="w-full border rounded p-2 text-xs"
                      onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                    <input required placeholder="Country" className="w-full border rounded p-2 text-xs"
                      onChange={(e) => setCust({ ...cust, country: e.target.value })} />
                    <input required placeholder="Address" className="w-full border rounded p-2 text-xs"
                      onChange={(e) => setCust({ ...cust, address: e.target.value })} />
                    <button className="w-full bg-emerald-600 text-white font-bold py-2.5 rounded text-xs">
                      Pay ${total.toFixed(2)}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="bg-slate-900 text-slate-400 text-xs py-6 px-4 mt-8">
        <div className="max-w-5xl mx-auto flex flex-wrap justify-between gap-3">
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
