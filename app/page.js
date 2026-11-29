'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, MessageCircle, X, Sparkles
} from 'lucide-react';

const CATS = [
  'All', 'Fashion & Shirts', 'Tech Gadgets', 'Home'
];
const INIT = [
  {
    id: '1',
    title: 'Luxury Cotton Slim Shirt',
    description: 'Wrinkle-free global bestseller.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 24.99,
    image_url: 'https://pollinations.ai'
  },
  {
    id: '2',
    title: 'Smart Neck Massager Pro',
    description: 'Cordless heated relief gadget.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 34.99,
    image_url: 'https://pollinations.ai'
  },
  {
    id: '3',
    title: 'Mini 4K Pocket Projector',
    description: '120-inch smart cinema anywhere.',
    category: 'Tech Gadgets',
    supplier_price: 45,
    selling_price: 64.99,
    image_url: 'https://pollinations.ai'
  }
];

export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [cust, setCust] = useState({
    name: '', email: '', country: '', address: ''
  });
  const [ok, setOk] = useState(false);
  const [chat, setChat] = useState(false);
  const [txt, setTxt] = useState('');
  const [msgs, setMsgs] = useState([
    { r: 'b', t: 'Welcome to Veltora Global!' }
  ]);

  useEffect(() => {
    supabase.from('products').select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data?.length) setItems([...data, ...INIT]);
      });
  }, []);

  const list = items.filter(
    (p) => (cat === 'All' || p.category === cat) &&
           (!q || p.title.toLowerCase()
             .includes(q.toLowerCase()))
  );
  async function doOrder(e) {
    e.preventDefault();
    const r = await fetch('/api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: sel, customer: cust })
    });
    if (r.ok) {
      setOk(true);
      setTimeout(() => { setSel(null); setOk(false); }, 2000);
    }
  }

  async function doChat(e) {
    e.preventDefault();
    if (!txt.trim()) return;
    const m = txt;
    setMsgs((p) => [...p, { r: 'u', t: m }]);
    setTxt('');
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: m })
    });
    const d = await r.json();
    setMsgs((p) => [...p, { r: 'b', t: d.reply }]);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-slate-900 text-white p-4">
        <div className="max-w-5xl mx-auto flex justify-between gap-2">
          <span onClick={() => setCat('All')}
            className="font-black flex items-center gap-1">
            <Sparkles className="text-amber-400 w-5 h-5" />
            VELTORA GLOBAL
          </span>
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search..."
            className="bg-slate-800 rounded-full px-3 py-1 text-xs" />
        </div>
        <div className="max-w-5xl mx-auto flex gap-2 pt-3 overflow-x-auto">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                cat === c ? 'bg-amber-400 text-black' : 'bg-slate-800'
              }`}>
              {c}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 flex-1 w-full">
        <div className="mb-4 bg-white border rounded-xl p-3 text-center">
          <span className="text-[10px] text-slate-400 block">
            SPONSORED AD SLOT
          </span>
          <div className="bg-slate-900 text-white rounded-lg py-2 text-xs font-bold mt-1">
            Veltora Ad Monetization Slot (AdSense / Monetag Ready)
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {list.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border overflow-hidden">
              <img src={p.image_url} alt={p.title}
                className="w-full h-48 object-cover" />
              <div className="p-3">
                <h2 className="font-bold text-sm">{p.title}</h2>
                <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                <div className="mt-3 flex justify-between items-center">
                  <span className="font-black">${p.selling_price}</span>
                  <button onClick={() => setSel(p)}
                    className="bg-slate-900 text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1">
                    <ShoppingBag className="w-3 h-3" /> Buy
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {sel && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 relative">
            <button onClick={() => setSel(null)} className="absolute top-3 right-3">
              <X className="w-4 h-4" />
            </button>
            {ok ? (
              <p className="text-center py-6 font-bold text-emerald-600">
                Order Confirmed!
              </p>
            ) : (
              <form onSubmit={doOrder} className="space-y-2">
                <h3 className="font-bold text-sm">Checkout — ${sel.selling_price}</h3>
                <input required placeholder="Name" className="w-full border rounded p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, name: e.target.value })} />
                <input required type="email" placeholder="Email" className="w-full border rounded p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                <input required placeholder="Country" className="w-full border rounded p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, country: e.target.value })} />
                <input required placeholder="Address" className="w-full border rounded p-2 text-xs"
                  onChange={(e) => setCust({ ...cust, address: e.target.value })} />
                <button className="w-full bg-emerald-600 text-white font-bold py-2 rounded text-xs">
                  Complete Order
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-40">
        {chat ? (
          <div className="bg-white w-64 rounded-xl shadow-xl border overflow-hidden">
            <div className="bg-slate-900 text-white p-2 flex justify-between text-xs font-bold">
              <span>Veltora AI</span>
              <button onClick={() => setChat(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-2 h-40 overflow-y-auto space-y-1.5 text-xs bg-slate-50">
              {msgs.map((m, i) => (
                <div key={i} className={`p-2 rounded ${m.r === 'u' ? 'bg-slate-900 text-white ml-4' : 'bg-white border mr-4'}`}>
                  {m.t}
                </div>
              ))}
            </div>
            <form onSubmit={doChat} className="p-1.5 border-t flex gap-1">
              <input value={txt} onChange={(e) => setTxt(e.target.value)}
                placeholder="Ask..." className="flex-1 text-xs border rounded px-2 py-1" />
              <button className="bg-indigo-600 text-white px-2 rounded text-xs">Send</button>
            </form>
          </div>
        ) : (
          <button onClick={() => setChat(true)} className="bg-slate-900 text-white p-3 rounded-full shadow-lg">
            <MessageCircle className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
