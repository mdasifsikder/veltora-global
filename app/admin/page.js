'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { DollarSign, TrendingUp, Users, Package as PackageIcon } from 'lucide-react';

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
    supplier_price: '', selling_price: '', image_url: '', affiliate_url: ''
  });
  const [msg, setMsg] = useState('');
  const [partners, setPartners] = useState([]);
  const [newPartner, setNewPartner] = useState({
    name: '', base_url: '', tracking_id: '', tracking_param: 'tag',
    category_specialty: 'All', commission_pct: ''
  });
  const [pay, setPay] = useState({
    payoneer_email: '', payoneer_link: '', bkash_number: '',
    nagad_number: '', bank_account: '', usdt_wallet: ''
  });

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
      .select('*').order('created_at', { ascending: false }).limit(20);
    setLogs(l || []);
    const { data: ap } = await supabase.from('affiliate_partners')
      .select('*').order('created_at', { ascending: false });
    setPartners(ap || []);
    const { data: ps } = await supabase.from('payment_settings').select('key,value');
    if (ps) {
      const map = { payoneer_email: '', payoneer_link: '', bkash_number: '', nagad_number: '', bank_account: '', usdt_wallet: '' };
      ps.forEach((row) => { if (map[row.key] !== undefined) map[row.key] = row.value; });
      setPay(map);
    }
  }

  useEffect(() => { if (auth) loadAll(); }, [auth]);

  const revenue = orders.reduce((s, o) => s + Number(o.total_paid || 0), 0);
  const profit = orders.reduce((s, o) => s + Number(o.net_profit || 0), 0);
  const uniqueCustomers = new Set((orders || []).map((o) => o.customer_email)).size;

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
      affiliate_url: (prod.affiliate_url || '').trim(),
      image_url: prod.image_url.trim()
    };

    if (editId) {
      await supabase.from('products').update(payload).eq('id', editId);
      setMsg('Product Updated!');
      setEditId(null);
    } else {
      await supabase.from('products').insert([payload]);
      setMsg('Published Live!');
    }
    setProd({ title: '', description: '', category: 'Tech Gadgets', supplier_price: '', selling_price: '', image_url: '', affiliate_url: '' });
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
      affiliate_url: item.affiliate_url || '',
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

  async function addPartner(e) {
    e.preventDefault();
    if (!newPartner.name.trim() || !newPartner.base_url.trim()) {
      setMsg('Partner name and base URL are required!');
      return;
    }
    const { error } = await supabase.from('affiliate_partners').insert([{
      name: newPartner.name.trim(),
      base_url: newPartner.base_url.trim(),
      tracking_id: (newPartner.tracking_id || '').trim(),
      tracking_param: (newPartner.tracking_param || 'tag').trim() || 'tag',
      category_specialty: newPartner.category_specialty || 'All',
      commission_pct: Number(newPartner.commission_pct || 5),
      active: true
    }]);
    if (error) { setMsg('Error adding partner: ' + error.message); return; }
    setMsg(`Partner "${newPartner.name}" added! AI agents will now discover products for it.`);
    setNewPartner({ name: '', base_url: '', tracking_id: '', tracking_param: 'tag', category_specialty: 'All', commission_pct: '' });
    loadAll();
    setTimeout(() => setMsg(''), 3500);
  }

  async function togglePartner(p) {
    await supabase.from('affiliate_partners').update({ active: !p.active }).eq('id', p.id);
    loadAll();
  }

  async function deletePartner(id) {
    await supabase.from('affiliate_partners').delete().eq('id', id);
    setMsg('Partner removed.');
    loadAll();
    setTimeout(() => setMsg(''), 2000);
  }

  async function savePaySettings(e) {
    e.preventDefault();
    for (const [key, value] of Object.entries(pay)) {
      await supabase.from('payment_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    }
    setMsg('Payment settings saved! Checkout now shows your live details.');
    setTimeout(() => setMsg(''), 3000);
  }

  async function updateOrder(id, fields) {
    await supabase.from('orders').update(fields).eq('id', id);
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
            Unlock Command Center
          </button>
          <a href="/" className="block text-center text-slate-400 text-xs underline">Back to Store</a>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-3">
        <h1 className="font-black text-amber-400">VELTORA COMMAND CENTER</h1>
        <div className="flex gap-2 text-xs">
          <a href="/" className="bg-slate-800 px-3 py-1.5 rounded-lg">Store</a>
          <button onClick={() => setAuth(false)} className="bg-red-600 px-3 py-1.5 rounded-lg">Logout</button>
        </div>
      </header>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: DollarSign, label: 'Total Revenue', value: `\$${revenue.toFixed(2)}`, color: 'text-emerald-400' },
          { icon: TrendingUp, label: 'Net Profit (45% Margin)', value: `\$${profit.toFixed(2)}`, color: 'text-amber-400' },
          { icon: PackageIcon, label: 'Orders', value: orders.length, color: 'text-indigo-400' },
          { icon: Users, label: 'Customers', value: uniqueCustomers, color: 'text-sky-400' }
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
            <Icon className={`w-4 h-4 mb-1.5 ${color}`} />
            <p className="text-[10px] text-slate-400">{label}</p>
            <p className={`font-black text-lg ${color}`}>{value}</p>
          </div>
        ))}
      </section>

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div className="flex justify-between items-center mb-1">
          <h2 className="font-bold text-sm">Affiliate & Dropshipping Partners ({partners.length})</h2>
        </div>
        <p className="text-[10px] text-slate-400 mb-3">
          Add unlimited networks. Active partners with the highest commission are auto-matched to new AI-discovered products.
        </p>

        <form onSubmit={addPartner} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-800/40 p-3 rounded-xl mb-3">
          <input required placeholder="Partner Name (e.g. Amazon Associates)" value={newPartner.name}
            onChange={(e) => setNewPartner({ ...newPartner, name: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <input required placeholder="Base Search/Product URL (https://...)" value={newPartner.base_url}
            onChange={(e) => setNewPartner({ ...newPartner, base_url: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none sm:col-span-2" />
          <input placeholder="Your Tracking ID" value={newPartner.tracking_id}
            onChange={(e) => setNewPartner({ ...newPartner, tracking_id: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <input placeholder="Tracking Parameter (e.g. tag, aff_id)" value={newPartner.tracking_param}
            onChange={(e) => setNewPartner({ ...newPartner, tracking_param: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <select value={newPartner.category_specialty}
            onChange={(e) => setNewPartner({ ...newPartner, category_specialty: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none">
            {['All', 'Fashion & Shirts', 'Tech Gadgets', 'Watches & Luxury', 'Home & Lifestyle', 'Software & AI'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input type="number" step="0.1" min="0" max="90" placeholder="Avg Commission % (e.g. 6)" value={newPartner.commission_pct}
            onChange={(e) => setNewPartner({ ...newPartner, commission_pct: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <div className="flex items-end">
            <button className="bg-amber-400 text-black py-2 px-4 rounded-lg font-black">+ Add New Partner</button>
          </div>
        </form>

        <div className="space-y-2 text-xs">
          {partners.map((p) => (
            <div key={p.id} className="flex flex-wrap justify-between items-center bg-slate-800/60 p-2.5 rounded-lg gap-2">
              <div className="min-w-0">
                <p className="font-bold">
                  {p.name}
                  <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] ${p.active ? 'bg-emerald-900 text-emerald-300' : 'bg-slate-700 text-slate-400'}`}>
                    {p.active ? 'Active' : 'Paused'}
                  </span>
                  {p.category_specialty !== 'All' && (
                    <span className="ml-1.5 text-[10px] text-indigo-300">{p.category_specialty} specialist</span>
                  )}
                </p>
                <p className="text-slate-400 truncate">{p.base_url} • {p.commission_pct}% • ?{p.tracking_param}={p.tracking_id || '(no id)'}</p>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <button onClick={() => togglePartner(p)} className="bg-slate-700 px-2.5 py-1 rounded font-bold">
                  {p.active ? 'Pause' : 'Activate'}
                </button>
                <button onClick={() => deletePartner(p.id)} className="bg-red-600 px-2.5 py-1 rounded font-bold">Remove</button>
              </div>
            </div>
          ))}
          {partners.length === 0 && (
            <p className="text-slate-500">No partners yet. Add one above and the AI agents start attaching your tracking links automatically.</p>
          )}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="font-bold text-sm mb-1">Payment Settings</h2>
        <p className="text-[10px] text-slate-400 mb-3">Buyers see these details at checkout. Empty fields hide that payment option automatically.</p>
        <form onSubmit={savePaySettings} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {[
            ['payoneer_email', 'Payoneer Email (receives global card payments)'],
            ['payoneer_link', 'Payoneer Payment Link (https://payoneer.com/...)'],
            ['bkash_number', 'bKash Merchant / Personal Number (01XXXXXXXXX)'],
            ['nagad_number', 'Nagad Merchant / Personal Number (01XXXXXXXXX)'],
            ['bank_account', 'Bank Transfer Details (bank, account name, number, branch)'],
            ['usdt_wallet', 'USDT Wallet Address (TRC20/ERC20)']
          ].map(([key, label]) => (
            <div key={key} className="space-y-1">
              <label className="text-slate-400 text-[10px]">{label}</label>
              {key === 'bank_account' ? (
                <textarea
                  value={pay[key]}
                  onChange={(e) => setPay({ ...pay, [key]: e.target.value })}
                  className="bg-slate-800 p-2 rounded-lg outline-none w-full" rows={2}
                />
              ) : (
                <input
                  value={pay[key]}
                  onChange={(e) => setPay({ ...pay, [key]: e.target.value })}
                  className="bg-slate-800 p-2 rounded-lg outline-none w-full"
                />
              )}
            </div>
          ))}
          <div className="sm:col-span-2">
            <button className="bg-emerald-600 py-2 px-4 rounded-lg font-bold">Save Payment Settings</button>
          </div>
        </form>
      </section>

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
          <input required type="number" step="0.01" placeholder="Selling Price ($) — supplier × 1.45" value={prod.selling_price}
            onChange={(e) => setProd({ ...prod, selling_price: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none" />
          <input placeholder="Affiliate Partner URL (optional — leaves Buy Now as direct checkout if empty)" value={prod.affiliate_url}
            onChange={(e) => setProd({ ...prod, affiliate_url: e.target.value })}
            className="bg-slate-800 p-2 rounded-lg outline-none sm:col-span-2" />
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
              <button type="button" onClick={() => { setEditId(null); setProd({ title: '', description: '', category: 'Tech Gadgets', supplier_price: '', selling_price: '', image_url: '', affiliate_url: '' }); }}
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
                  <p className="font-bold truncate">{p.title} {p.affiliate_url && <span className="text-amber-400">• Affiliate</span>}</p>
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

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl overflow-x-auto">
        <h2 className="font-bold text-sm mb-3">Orders & Courier Tracking</h2>
        <div className="space-y-2 text-xs">
          {orders.map((o) => (
            <div key={o.id} className="bg-slate-800/60 p-2.5 rounded-lg space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-bold">#{o.id} {o.customer_name} — ${Number(o.total_paid).toFixed(2)} (Profit ${Number(o.net_profit).toFixed(2)})</span>
                <select value={o.status || 'Order Confirmed'}
                  onChange={(e) => updateOrder(o.id, { status: e.target.value })}
                  className="bg-slate-700 p-1 rounded outline-none">
                  {['Order Confirmed', 'Dispatched to Supplier', 'In Transit', 'Delivered'].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <p className="text-slate-400">{o.customer_email} • {o.payment_method}{o.trx_id ? ` • TrxID: ${o.trx_id}` : ''}</p>
              <p className="text-slate-400">{o.shipping_address}</p>
              <div className="flex items-center gap-2">
                <input
                  placeholder="International courier tracking number"
                  defaultValue={o.tracking_code || ''}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val && val !== (o.tracking_code || '')) updateOrder(o.id, { tracking_code: val });
                  }}
                  className="bg-slate-700 p-1.5 rounded outline-none flex-1"
                />
                {o.tracking_code && (
                  <a href={`https://www.17track.net/en/track?nums=${encodeURIComponent(o.tracking_code)}`} target="_blank" rel="noreferrer"
                    className="text-indigo-400 underline flex-shrink-0">Verify ↗</a>
                )}
              </div>
            </div>
          ))}
          {orders.length === 0 && <p className="text-slate-500">No orders yet.</p>}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="font-bold text-sm mb-3">AI Agent Activity (Last 20 Runs)</h2>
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