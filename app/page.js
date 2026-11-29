'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { ShoppingBag, MessageCircle, X, Search, Sparkles } from 'lucide-react';

const CATS = ['All', 'Fashion & Shirts', 'Tech Gadgets', 'Home', 'Software'];
const INIT = [
  { id: '1', title: 'Luxury Cotton Slim Shirt', description: 'Wrinkle-free global fashion bestseller.', category: 'Fashion & Shirts', supplier_price: 18, selling_price: 24.99, image_url: 'https://pollinations.ai' },
  { id: '2', title: 'Smart Neck Massager Pro', description: 'Heated cordless deep-tissue relief.', category: 'Tech Gadgets', supplier_price: 22, selling_price: 34.99, image_url: 'https://pollinations.ai' },
  { id: '3', title: 'Mini 4K Pocket Projector', description: '120-inch smart cinema anywhere.', category: 'Tech Gadgets', supplier_price: 45, selling_price: 64.99, image_url: 'https://pollinations.ai' }
];

export default function Home() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [cust, setCust] = useState({ name: '', email: '', country: '', address: '' });
  const [ok, setOk] = useState(false);

  useEffect(() => {
    supabase.from('products').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      if (data?.length) setItems([...data, ...INIT]);
    });
  }, []);

  const filtered = items.filter(p => (cat === 'All' || p.category === cat) && (!q || p.title.toLowerCase().includes(q.toLowerCase())));

  async function doOrder(e) {
    e.preventDefault();
    await fetch('/api/order', { method: 'POST', body: JSON.stringify({ product: sel, customer: cust }) });
    setOk(true);
    setTimeout(() => { setSel(null); setOk(false); }, 2000);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex justify-between w-full sm:w-auto items-center">
            <span className="font-black text-lg flex items-center gap-1.5"><Sparkles className="text-amber-400 w-5 h-5" /> VELTORA GLOBAL</span>
            <a href="/admin" className="text-xs bg-slate-800 px-3 py-1 rounded-lg">Admin</a>
          </div>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search shirts, gadgets..." className="w-full sm:max-w-md bg-slate-800 rounded-full px-4 py-2 text-sm focus:outline-none" />
        </div>
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto pt-3">
          {CATS.map(c => <button key={c} onClick={() => setCat(c)} className={`px-3.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${cat === c ? 'bg-amber-400 text-slate-950' : 'bg-slate-800'}`}>{c}</button>)}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 flex-1 w-full">
        <div className="mb-5 bg-white border rounded-xl p-3 text-center">
          <span className="text-[10px] text-slate-400 uppercase block">Sponsored Partner • Top Banner</span>
          <div className="bg-slate-900 text-white rounded-lg py-2.5 px-3 text-xs font-semibold mt-1">
            Veltora Global Ad Monetization Slot (AdSense / Monetag Ready)
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(p => (
            <div key={p.id} className="bg-white rounded-2xl border overflow-hidden flex flex-col">
              <img src={p.image_url} alt={p.title} className="w-full h-52 object-cover" />
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold text-indigo-600 uppercase">{p.category}</span>
                  <h2 className="font-bold text-base mt-1">{p.title}</h2>
                  <p className="text-slate-500 text-xs mt-1">{p.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t flex justify-between items-center">
                  <span className="text-xl font-black">${Number(p.selling_price).toFixed(2)}</span>
                  <button onClick={() => setSel(p)} className="bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1"><ShoppingBag className="w-3.5 h-3.5" /> Buy Now</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {sel && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 relative">
            <button onClick={() => setSel(null)} className="absolute top-3 right-3"><X className="w-5 h-5" /></button>
            {ok ? <p className="text-center py-8 font-bold text-emerald-600 text-lg">Order Confirmed!</p> : (
              <form onSubmit={doOrder} className="space-y-3">
                <h3 className="font-bold">Express Checkout — ${Number(sel.selling_price).toFixed(2)}</h3>
                <input required placeholder="Full Name" className="w-full border rounded-lg p-2 text-sm" onChange={e => setCust({ ...cust, name: e.target.value })} />
                <input required type="email" placeholder="Email" className="w-full border rounded-lg p-2 text-sm" onChange={e => setCust({ ...cust, email: e.target.value })} />
                <input required placeholder="Country" className="w-full border rounded-lg p-2 text-sm" onChange={e => setCust({ ...cust, country: e.target.value })} />
                <textarea required placeholder="Shipping Address" className="w-full border rounded-lg p-2 text-sm" rows="2" onChange={e => setCust({ ...cust, address: e.target.value })} />
                <button className="w-full bg-emerald-600 text-white font-bold py-2.5 rounded-lg">Complete Order</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
