'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function RealPhotoAdmin() {
  const [pass, setPass] = useState('');
  const [auth, setAuth] = useState(false);
  const [err, setErr] = useState('');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [logs, setLogs] = useState([]);
  const [editId, setEditId] = useState(null);
  const [prod, setProd] = useState({
    title: '', description: '', category: 'Tech Gadgets',
    supplier_price: '', selling_price: '', image_url: ''
  });
  const [msg, setMsg] = useState('');

  async function login(e) {
    e.preventDefault();
    const r = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pass })
    });
    if (r.ok) { setAuth(true); setErr(''); }
    else { setErr('Access Denied!'); }
  }

  async function loadAll() {
    const { data: p } = await supabase.from('products')
      .select('*').order('created_at', { ascending: false });
    setProducts(p || []);
    const { data: o } = await supabase.from('orders')
      .select('*').order('created_at', { ascending: false });
    setOrders(o || []);
    const { data: l } = await supabase.from('agent_logs')
      .select('*').order('created_at', { ascending: false }).limit(10);
    setLogs(l || []);
  }

  useEffect(() => { if (auth) loadAll(); }, [auth]);

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 700;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setProd((prev) => ({ ...prev, image_url: compressed }));
        setMsg('Original Photo Attached!');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function saveProduct(e) {
    e.preventDefault();
    if (!prod.title.trim() || !prod.image_url.trim()) {
      setMsg('Please add a title and upload a photo or paste an image URL!');
      return;
    }
    const payload = {
      title: prod.title,
      description: prod.description || 'Original verified product with worldwide shipping.',
      category: prod.category,
      supplier_price: Number(prod.supplier_price),
      selling_price: Number(prod.selling_price),
      image_url: prod.image_url.trim()
    };

    if (editId) {
      await supabase.from('products').update(payload).eq('id', editId);
      setMsg('Product Updated with Original Photo!');
      setEditId(null);
    } else {
      await supabase.from('products').insert([payload]);
      setMsg('Published Live with Exact Original Photo!');
    }
    setProd({
      title: '', description: '', category: 'Tech Gadgets',
      supplier_price: '', selling_price: '', image_url: ''
    });
    loadAll();
    setTimeout(() => setMsg(''), 3000);
  }

  function startEdit(item) {
    setEditId(item.id);
    setProd({
      title: item.title,
      description: item.description || '',
      category: item.category || 'Tech Gadgets',
      supplier_price: item.supplier_price,
      selling_price: item.selling_price,
      image_url: item.image_url || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteProduct(id) {
    await supabase.from('products').delete().eq('id', id);
    setMsg('Deleted!');
    loadAll();
    setTimeout(() => setMsg(''), 2000);
  }

  async function updateOrderStatus(id, st) {
    await supabase.from('orders').update({ status: st }).eq('id', id);
    loadAll();
  }

  if (!auth) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form onSubmit={login} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl w-full max-w-xs space-y-3">
          <h1 className="text-white font-black text-center text-lg">VELTORA ADMIN</h1>
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="Admin Password"
            className="w-full bg-slate-800 text-white p-2.5 rounded-lg text-xs outline-none"
          />
          {err && <p className="text-red-400 text-xs text-center">{err}</p>}
          <button className="w-full bg-amber-400 text-black py-2.5 rounded-lg text-xs font-black">
            Unlock Dashboard
          </button>
          <a href="/" className="block text-center text-slate-400 text-xs underline">Back to Store</a>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-3">
        <h1 className="font-black text-amber-400">VELTORA ADMIN DASHBOARD</h1>
        <div className="flex gap-2 text-xs">
          <a href="/" className="bg-slate-800 px-3 py-1.5 rounded-lg">Store</a>
          <button onClick={() => setAuth(false)} className="bg-red-600 px-3 py-1.5 rounded-lg">Logout</button>
        </div>
      </header>

      {msg && <p className="bg-emerald-900/50 text-emerald-300 text-xs p-2.5 rounded-lg">{msg}</p>}

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="font-bold text-sm mb-3">{editId ? 'Edit Product' : 'Add New Product'}</h2>
        <form onSubmit={saveProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <input required placeholder="Product Title" value={prod.title}
            onChange={(e) => setProd({ ...prod, title: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <select value={prod.category} onChange={(e) => setProd({ ...prod, category: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none">
            {['Tech Gadgets', 'Fashion & Shirts', 'Watches & Luxury', 'Home & Lifestyle', 'Software & AI'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input required type="number" step="0.01" placeholder="Supplier Price ($)" value={prod.supplier_price}
            onChange={(e) => setProd({ ...prod, supplier_price: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <input required type="number" step="0.01" placeholder="Selling Price ($)" value={prod.selling_price}
            onChange={(e) => setProd({ ...prod, selling_price: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <textarea placeholder="Description" value={prod.description}
            onChange={(e) => setProd({ ...prod, description: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none sm:col-span-2" rows={2} />
          <input type="file" accept="image/*" onChange={handleFileSelect}
            className="bg-slate-800 p-2 rounded-lg text-slate-300" />
          <input placeholder="...or paste image URL" value={prod.image_url.startsWith('data:') ? '(uploaded photo attached)' : prod.image_url}
            onChange={(e) => setProd({ ...prod, image_url: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          {prod.image_url && (
            <img src={prod.image_url} alt="preview" className="w-24 h-24 object-cover rounded-lg border border-slate-700" />
          )}
          <div className="flex gap-2 items-end">
            <button className="bg-indigo-600 py-2 px-4 rounded-lg font-bold">Save Product</button>
            {editId && (
              <button type="button" onClick={() => { setEditId(null); setProd({ title: '', description: '', category: 'Tech Gadgets', supplier_price: '', selling_price: '', image_url: '' }); }}
                className="bg-slate-700 py-2 px-4 rounded-lg">Cancel</button>
            )}
          </div>
        </form>
      </section>

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="font-bold text-sm mb-3">Products ({products.length})</h2>
        <div className="space-y-2 text-xs">
          {products.map((p) => (
            <div key={p.id} className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-lg gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {p.image_url && <img src={p.image_url} alt={p.title} className="w-10 h-10 rounded object-cover flex-shrink-0" />}
                <div className="min-w-0">
                  <p className="font-bold truncate">{p.title}</p>
                  <p className="text-slate-400">{p.category} • ${Number(p.selling_price).toFixed(2)}</p>
                </div>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <button onClick={() => startEdit(p)} className="bg-amber-400 text-black px-2.5 py-1 rounded font-bold">Edit</button>
                <button onClick={() => deleteProduct(p.id)} className="bg-red-600 px-2.5 py-1 rounded font-bold">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="font-bold text-sm mb-3">Orders ({orders.length})</h2>
        <div className="space-y-2 text-xs">
          {orders.map((o) => (
            <div key={o.id} className="bg-slate-800/60 p-2.5 rounded-lg space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-bold">#{o.id} {o.customer_name} — ${Number(o.total_paid).toFixed(2)} (Profit ${Number(o.net_profit).toFixed(2)})</span>
                <select value={o.status || 'Order Confirmed'} onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                  className="bg-slate-700 p-1 rounded outline-none">
                  {['Order Confirmed', 'Dispatched to Supplier', 'In Transit', 'Delivered'].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <p className="text-slate-400">{o.customer_email} • {o.shipping_address}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="font-bold text-sm mb-3">AI Agent Activity</h2>
        <div className="space-y-1.5 text-xs text-slate-300">
          {logs.map((l) => (
            <p key={l.id}>{new Date(l.created_at).toLocaleString()} — {l.agent_name}: +{l.products_added} products ({l.note})</p>
          ))}
          {logs.length === 0 && <p className="text-slate-500">No agent runs yet.</p>}
        </div>
      </section>
    </div>
  );
}