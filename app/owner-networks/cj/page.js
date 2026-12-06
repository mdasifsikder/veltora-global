'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';

export default function CjCatalogDiscoveryPage() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetch('/api/auth').then(response => response.json()).then(data => {
      setAuthenticated(Boolean(data.authenticated));
    }).catch(() => setError('Could not verify the owner session.')).finally(() => setChecking(false));
  }, []);

  const discover = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/networks/cj/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'CJ discovery failed.');
      setResult(data);
    } catch (err) {
      setError(err.message || 'CJ discovery failed.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) return <main className="min-h-screen bg-slate-950 p-8 text-slate-300">Checking owner session…</main>;
  if (!authenticated) return <main className="min-h-screen bg-slate-950 p-8 text-white"><div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6"><h1 className="text-xl font-bold">Owner sign-in required</h1><p className="mt-2 text-sm text-slate-400">Sign in to the private Admin Panel first, then open this page again.</p><a className="mt-4 inline-flex rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950" href="/admin">Open Admin</a></div></main>;

  return <main className="min-h-screen bg-slate-950 text-white">
    <header className="border-b border-slate-800"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5"><div><p className="text-xs font-black tracking-[.2em] text-amber-400">VELTORA GLOBAL</p><h1 className="mt-1 text-xl font-black">CJ Joined Advertiser Discovery</h1></div><a href="/owner-networks" className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs"><ArrowLeft size={15}/> Network Control</a></div></header>
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <section className="rounded-2xl border border-amber-700/40 bg-slate-900 p-5"><div className="flex items-center gap-2"><ShieldCheck className="text-amber-400"/><h2 className="font-bold">Approval-first catalog workflow</h2></div><p className="mt-2 text-sm leading-6 text-slate-300">This read-only scan asks CJ for advertisers whose relationship with Veltora is explicitly marked joined, then lists only their product feeds. Non-joined advertisers are excluded. Nothing is imported, published, or changed by this scan.</p><button onClick={discover} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-50"><RefreshCw size={15} className={busy?'animate-spin':''}/>{busy?'Checking CJ approvals…':'Discover joined advertisers & feeds'}</button></section>
      {error && <div className="rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">{error}</div>}
      {result && <><section className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Joined advertisers (CJ total)</p><p className="mt-1 text-2xl font-bold tabular-nums">{result.joined_advertiser_count}</p></div><div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Joined advertisers returned</p><p className="mt-1 text-2xl font-bold tabular-nums">{result.returned_joined_advertisers}</p></div><div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Joined feeds / reported products</p><p className="mt-1 text-2xl font-bold tabular-nums">{result.feed_count_for_joined_advertisers} / {Number(result.joined_product_count_reported||0).toLocaleString()}</p></div></section>
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 className="font-bold">Verified joined advertisers</h2><p className="mt-1 text-xs text-slate-400">First page only (up to 100 records); advertiser approval status is returned by CJ.</p><div className="mt-3 divide-y divide-slate-800">{(result.advertisers||[]).map(item=><div key={item.advertiser_id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{item.name || 'Advertiser'} <span className="text-xs font-normal text-slate-500">· CID {item.advertiser_id}</span></p><span className={item.account_status.toLowerCase()==='active'?'text-xs text-emerald-300':'text-xs text-amber-300'}>{item.account_status || 'Status not supplied'}</span></div><p className="mt-1 text-xs text-slate-400">{item.category?.join(' · ') || 'Category not supplied'}{item.seven_day_epc ? ' · 7-day EPC '+item.seven_day_epc : ''}</p></div>)}</div>{!result.advertisers?.length && <p className="mt-3 text-sm text-slate-400">CJ returned no joined advertiser relationships for this publisher account.</p>}</section>
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 className="font-bold">Product feeds from joined advertisers</h2><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-xs"><thead className="text-slate-400"><tr><th className="p-2">Advertiser</th><th className="p-2">Feed</th><th className="p-2">Products</th><th className="p-2">Country / Currency</th><th className="p-2">Last updated</th></tr></thead><tbody>{(result.feeds||[]).map(feed=><tr key={feed.feed_id} className="border-t border-slate-800"><td className="p-2">{feed.advertiser_name}</td><td className="p-2">{feed.feed_name}</td><td className="p-2 tabular-nums">{feed.product_count.toLocaleString()}</td><td className="p-2">{feed.country} / {feed.currency}</td><td className="p-2">{feed.last_updated ? new Date(feed.last_updated).toLocaleDateString() : '—'}</td></tr>)}</tbody></table></div>{!result.feeds?.length && <p className="mt-3 text-sm text-slate-400">No product feeds were returned for the joined advertisers on this scan.</p>}</section>
      <p className="text-xs leading-5 text-slate-500">{result.note} Advertiser records are paginated by CJ; this scan checks the first 100 joined advertisers only.</p></>}
    </div>
  </main>;
}
