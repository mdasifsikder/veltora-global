'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function AdminPage() {
  const [pass, setPass] = useState('');
  const [logged, setLogged] = useState(false);
  const [orders, setOrders] = useState([]);
  const [leads, setLeads] = useState([]);
  const [status, setStatus] = useState('Checking...');

  useEffect(() => {
    if (!logged) return;
    supabase.from('orders').select('*').then(({ data, error }) => {
      if (error) { setStatus('DB Error: ' + error.message); }
      else { setStatus('Supabase Connected'); setOrders(data || []); }
    });
    supabase.from('customers_leads').select('*').then(({ data }) => setLeads(data || []));
  }, [logged]);

  if (!logged) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
        <form onSubmit={(e) => { e.preventDefault(); if (pass === 'veltora2026') setLogged(true); }}
          className="bg-white p-6 rounded-2xl max-w-xs w-full space-y-3">
          <h1 className="font-black text-center text-slate-900">VELTORA ADMIN</h1>
          <input type="password" placeholder="Password" className="w-full border rounded-lg p-2.5 text-sm"
            value={pass} onChange={(e) => setPass(e.target.value)} />
          <button type="submit" className="w-full bg-slate-900 text-white py-2.5 rounded-lg font-bold text-sm">
            Unlock
          </button>
        </form>
      </div>
    );
  }

  const profit = orders.reduce((s, o) => s + Number(o.net_profit || 0), 0);
  return (
    <div className="min-h-screen bg-slate-50 p-4 max-w-3xl mx-auto space-y-4">
      <div className="bg-white p-4 rounded-xl border flex justify-between items-center">
        <div>
          <h1 className="font-black text-slate-900">COMMAND CENTER</h1>
          <p className="text-xs text-emerald-600 font-semibold">{status}</p>
        </div>
        <a href="/" className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg">Store</a>
      </div>
      <div className="bg-white p-4 rounded-xl border">
        <p className="text-xs text-slate-500 font-bold">NET PROFIT ($20,000+ MINIMUM FLOOR)</p>
        <p className="text-2xl font-black text-emerald-600">${profit.toFixed(2)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white p-4 rounded-xl border">
          <p className="text-xs text-slate-500">Orders</p>
          <p className="text-xl font-black">{orders.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border">
          <p className="text-xs text-slate-500">Marketing Leads</p>
          <p className="text-xl font-black text-indigo-600">{leads.length}</p>
        </div>
      </div>
    </div>
  );
}
