'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, ShieldCheck, ExternalLink } from 'lucide-react';

export default function CjCatalogDiscoveryPage() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState('');
  const [relationship, setRelationship] = useState('joined');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [prospects, setProspects] = useState([]);
  const [prospectMeta, setProspectMeta] = useState(null);
  const [prospectBusy, setProspectBusy] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('checking');

  const testCjConnection = async () => {
    setConnectionStatus('testing');
    setError('');
    try {
      const response = await fetch('/api/admin/networks/cj/test', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.connection_status !== 'connected') throw new Error(payload.error || 'CJ API connection test did not succeed.');
      setConnectionStatus('connected');
      return true;
    } catch (err) {
      setConnectionStatus('error');
      setError(err.message || 'CJ API connection test failed.');
      return false;
    }
  };

  const loadProspects = async (refresh = false) => {
    if (refresh && !(await testCjConnection())) return null;
    setProspectBusy(true);
    try {
      const response = await fetch('/api/admin/networks/cj/prospects', {
        method: refresh ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: refresh ? JSON.stringify({}) : undefined
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Could not load CJ opportunities.');
      setProspects(payload.prospects || []);
      setProspectMeta(payload);
      return payload;
    } catch (err) {
      setError(err.message || 'Could not load CJ opportunities.');
      return null;
    } finally {
      setProspectBusy(false);
    }
  };

  useEffect(() => {
    fetch('/api/auth').then(response => response.json()).then(async data => {
      setAuthenticated(Boolean(data.authenticated));
      if (data.authenticated) {
        const connected = await testCjConnection();
        if (connected) await loadProspects(false);
      }
    }).catch(() => setError('Could not verify the owner session.')).finally(() => setChecking(false));
  }, []);

  const importJoinedProducts = async () => {
    setImportBusy(true);
    setImportResult(null);
    setError('');
    try {
      const response = await fetch('/api/admin/networks/cj/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'CJ product import failed.');
      setImportResult(data);
    } catch (err) {
      setError(err.message || 'CJ product import failed.');
    } finally {
      setImportBusy(false);
    }
  };

  const discover = async (nextPage = 1, nextRelationship = relationship) => {
    if (!(await testCjConnection())) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/networks/cj/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relationship: nextRelationship, page: nextPage })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'CJ discovery failed.');
      setRelationship(nextRelationship);
      setPage(nextPage);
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
    <header className="border-b border-slate-800"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5"><div><p className="text-xs font-black tracking-[.2em] text-amber-400">VELTORA GLOBAL</p><h1 className="mt-1 text-xl font-black">CJ Advertiser & Product Discovery</h1></div><a href="/owner-networks" className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs"><ArrowLeft size={15}/> Network Control</a></div></header>
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <section className="rounded-2xl border border-amber-700/40 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><ShieldCheck className="text-amber-400"/><h2 className="font-bold">CJ publisher catalogue</h2></div><div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${connectionStatus === 'connected' ? 'bg-emerald-950 text-emerald-300' : connectionStatus === 'error' ? 'bg-red-950 text-red-300' : 'bg-amber-950 text-amber-300'}`}>{connectionStatus === 'connected' ? 'API connected' : connectionStatus === 'testing' || connectionStatus === 'checking' ? 'Testing API…' : 'API not verified'}</span><button onClick={testCjConnection} disabled={connectionStatus === 'testing' || connectionStatus === 'checking'} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold disabled:opacity-50">Test CJ API</button></div></div>
        <p className="mt-2 text-sm leading-6 text-slate-300">Browse both advertisers you have joined and advertisers you can apply to. Non-joined product previews are for research only; they are not commission-ready and are never published.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => discover(1, 'notjoined')} disabled={busy} className={`rounded-lg px-4 py-2 text-sm font-semibold ${relationship === 'notjoined' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-white'}`}>Find advertisers to join</button>
          <button onClick={() => discover(1, 'joined')} disabled={busy} className={`rounded-lg px-4 py-2 text-sm font-semibold ${relationship === 'joined' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-white'}`}>My joined advertisers</button>
          <button onClick={() => discover(page, relationship)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm"><RefreshCw size={14} className={busy ? 'animate-spin' : ''}/>{busy ? 'Loading CJ…' : 'Refresh'}</button>
        </div>
      </section>
      <section className="rounded-2xl border border-indigo-800/60 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Daily CJ advertiser opportunities</h2>
            <p className="mt-1 text-xs text-slate-400">Saved prospect list, ranked by a transparent rule-based score. This is not an approval or an AI prediction.</p>
          </div>
          <button onClick={() => loadProspects(true)} disabled={prospectBusy} className="rounded-lg bg-indigo-500 px-4 py-2 text-xs font-bold disabled:opacity-50">
            {prospectBusy ? 'Scanning CJ…' : 'Run discovery now'}
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-800 p-3"><p className="text-[11px] text-slate-400">Saved prospects</p><p className="mt-1 text-xl font-bold">{Number(prospectMeta?.total_saved || 0).toLocaleString()}</p></div>
          <div className="rounded-lg bg-slate-800 p-3"><p className="text-[11px] text-slate-400">CJ matching advertisers</p><p className="mt-1 text-xl font-bold">{Number(prospectMeta?.total_matched || 0).toLocaleString()}</p></div>
          <div className="rounded-lg bg-slate-800 p-3"><p className="text-[11px] text-slate-400">Last discovery</p><p className="mt-1 text-xs font-semibold">{prospectMeta?.last_run_at ? new Date(prospectMeta.last_run_at).toLocaleString() : 'Not run yet'}</p></div>
        </div>
        <div className="mt-3 divide-y divide-slate-800">
          {prospects.map(item => <div key={item.advertiser_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{item.advertiser_name || 'CJ advertiser'} <span className="text-[10px] font-normal text-slate-500">· {item.advertiser_id}</span></p>
              <p className="mt-1 text-[11px] text-slate-400">{(item.category || []).join(' · ') || 'Category not supplied'} · {item.account_status || 'Status not supplied'} · 3-month EPC: {item.three_month_epc ?? 'Not supplied'}</p>
              <p className="mt-1 text-[10px] text-slate-500">{item.priority_reason}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-indigo-950 px-2 py-1 text-xs font-bold text-indigo-200">Score {item.priority_score}/100</span>
              {item.program_url && <a href={item.program_url} target="_blank" rel="noreferrer" className="rounded-lg bg-amber-400 px-3 py-2 text-[11px] font-bold text-slate-950">Open CJ programme</a>}
            </div>
          </div>)}
          {!prospects.length && <p className="py-3 text-xs text-slate-400">No saved prospects yet. Run discovery now or wait for the daily scheduled agent.</p>}
        </div>
        <p className="mt-3 text-[10px] leading-5 text-slate-500">The daily agent scans five 100-record CJ pages per run and rotates its page cursor to cover the full catalogue over time. Prospects remain research-only: no application is submitted, no programme is marked approved, and no non-joined product is imported.</p>
      </section>
      {error && <div className="rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">{error}</div>}
      {result && <>
        <section className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Total matching advertisers</p><p className="mt-1 text-2xl font-bold tabular-nums">{Number(result.total_matched || 0).toLocaleString()}</p></div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Advertisers on this page</p><p className="mt-1 text-2xl font-bold tabular-nums">{result.returned_advertisers}</p></div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Product feeds</p><p className="mt-1 text-2xl font-bold tabular-nums">{result.feed_count}</p></div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Products reported by feeds</p><p className="mt-1 text-2xl font-bold tabular-nums">{Number(result.reported_product_count || 0).toLocaleString()}</p></div>
        </section>
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="font-bold">{result.relationship_status_verified === false ? 'Advertisers with tracking links (relationship unconfirmed)' : relationship === 'joined' ? 'Your joined advertiser programmes' : 'Advertiser programmes to apply to'}</h2>
          <div className="mt-3 divide-y divide-slate-800">
            {(result.advertisers || []).map(item => <div key={item.advertiser_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="text-sm font-semibold">{item.name || 'Advertiser'} <span className="text-xs font-normal text-slate-500">· CID {item.advertiser_id}</span></p><p className="mt-1 text-xs text-slate-400">{item.category?.join(' · ') || 'Category not supplied'}{item.three_month_epc ? ' · 3-month EPC ' + item.three_month_epc : ''} · {item.account_status || 'Account status not supplied'}</p></div>
              {relationship === 'notjoined' && item.program_url && <a href={item.program_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950">Visit programme <ExternalLink size={12}/></a>}
            </div>)}
          </div>
          {!result.advertisers?.length && <p className="mt-3 text-sm text-slate-400">CJ returned no advertisers for this filter.</p>}
          <div className="mt-4 flex items-center justify-between text-xs text-slate-400"><span>Page {page} · 100 records per page</span><div className="flex gap-2"><button disabled={busy || page <= 1} onClick={() => discover(page - 1)} className="rounded bg-slate-800 px-3 py-2 disabled:opacity-40">Previous</button><button disabled={busy || !result.has_more} onClick={() => discover(page + 1)} className="rounded bg-slate-800 px-3 py-2 disabled:opacity-40">Next</button></div></div>
        </section>
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">Product preview from CJ feeds</h2>
            {relationship === 'joined' && result.relationship_status_verified !== false && <button onClick={importJoinedProducts} disabled={importBusy} className="rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50">{importBusy ? 'Importing drafts…' : 'Import joined products as unpublished drafts'}</button>}
          </div>
          {importResult && <p className="mt-3 rounded-lg border border-emerald-900 bg-emerald-950/30 p-3 text-sm text-emerald-200">CJ import result: {Number(importResult.imported || 0)} new draft(s), {Number(importResult.skipped || 0)} skipped. Published: {Number(importResult.published || 0)}. {importResult.message || ''}</p>}
          <p className="mt-1 text-xs text-slate-400">{result.relationship_status_verified === false ? 'CJ returned tracking URLs, but advertiser approval/relationship is not confirmed. Import is disabled until the relationship can be verified.' : relationship === 'joined' ? 'Joined-program product preview; use the import workflow to create unpublished drafts with CJ click links.' : 'Non-joined products are preview-only. Apply to the advertiser first; do not publish or use these products for affiliate promotion before approval.'}</p>
          {result.product_preview_error && <p className="mt-3 text-sm text-amber-300">{result.product_preview_error}</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(result.products || []).map(product => <article key={product.advertiser_id + ':' + product.product_id} className="rounded-lg border border-slate-800 p-3">
              <p className="text-sm font-semibold">{product.title}</p><p className="mt-1 text-xs text-slate-400">{product.advertiser_name} · {product.currency} {product.price}</p><p className="mt-2 text-xs leading-5 text-slate-500">{product.description || 'No description supplied by CJ.'}</p><p className="mt-2 text-[11px] text-slate-600">CJ product ID: {product.product_id}</p>{(product.click_url_https || product.click_url) && <p className="mt-1 text-[11px] font-semibold text-emerald-300">CJ returned an HTTPS tracking URL; redirect destination not independently checked</p>}
            </article>)}
          </div>
          {!result.products?.length && !result.product_preview_error && <p className="mt-3 text-sm text-slate-400">No product details were returned for this page. Feed summary counts are shown above.</p>}
        </section>
        <p className="text-xs leading-5 text-slate-500">{result.note}</p>
      </>}
    </div>
  </main>;
}
