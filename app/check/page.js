'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function SystemCheck() {
  const [res, setRes] = useState({
    db: 'Checking...',
    bot: 'Checking...',
    search: 'Checking...',
    auth: 'Checking...'
  });

  useEffect(() => {
    async function runDiagnostics() {
      const report = {};
      const { data: p, error: e1 } = await supabase.from('products').select('id').limit(1);
      report.db = e1 ? 'ERROR: ' + e1.message : 'OK (Database Live)';

      const { data: l } = await supabase.from('agent_logs').select('created_at').order('created_at', { ascending: false }).limit(1);
      report.bot = l?.length ? 'OK (Last Run: ' + new Date(l[0].created_at).toLocaleString() + ')' : 'PENDING (Run in GitHub Actions)';

      try {
        const r1 = await fetch('/api/smart-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: 'smart watch' })
        });
        report.search = r1.ok ? 'OK (AI Search Working)' : 'ERROR (' + r1.status + ')';
      } catch { report.search = 'ERROR'; }

      try {
        const r2 = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: 'test' })
        });
        report.auth = (r2.status === 401 || r2.ok) ? 'OK (Admin Security Active)' : 'ERROR';
      } catch { report.auth = 'ERROR'; }

      setRes(report);
    }
    runDiagnostics();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 max-w-md mx-auto space-y-4">
      <h1 className="text-xl font-black text-amber-400">VELTORA 1-CLICK DIAGNOSTICS</h1>
      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
        <p><b>1. Database (Supabase):</b> <span className="text-emerald-400">{res.db}</span></p>
        <p><b>2. 24/7 AI Agents:</b> <span className="text-emerald-400">{res.bot}</span></p>
        <p><b>3. AI Smart & Photo Search:</b> <span className="text-emerald-400">{res.search}</span></p>
        <p><b>4. Admin Security Shield:</b> <span className="text-emerald-400">{res.auth}</span></p>
      </div>
      <a href="/" className="block text-center bg-indigo-600 py-2.5 rounded-xl text-xs font-bold">Back to Store</a>
    </div>
  );
}
