'use client';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, Search } from 'lucide-react';

export default function CjProspectsPage() {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (nextPage = 1, search = query) => {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(nextPage), page_size: '50' });
      if (search.trim()) params.set('q', search.trim());
      const response = await fetch('/api/admin/prospects?' + params.toString(), { cache: 'no-store' });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) { window.location.assign('/admin'); return; }
      if (!response.ok) throw new Error(body.error || 'Could not load prospects.');
      setRows(body.prospects || []);
      setTotal(Number(body.total || 0));
      setPage(Number(body.page || nextPage));
    } catch (e) { setError(e.message || 'Could not load prospects.'); }
    finally { setBusy(false); }
  }, [query]);

  useEffect(() => { load(1, ''); }, []);

  const money = value => value == null ? '—' : Number(value).toFixed(2);
  const categories = value => Array.isArray(value) ? value.join(', ') : String(value || '—');

  return <main className="min-h-screen bg-slate-950 p-4 text-white sm:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <a href="/admin" className="inline-flex items-center gap-2 text-xs text-cyan-300"><ArrowLeft size={14}/> Owner Control Center</a>
          <p className="mt-4 text-xs font-black uppercase tracking-[.2em] text-cyan-300">CJ Affiliate · Research only</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Advertiser prospects</h1>
          <p className="mt-2 max-w-3xl text-xs leading-6 text-slate-400">These are discovered programmes, not approved partnerships. This screen is read-only: it does not apply, join advertisers, change statuses, or import their products.</p>
        </div>
        <button type="button" onClick={() => load(1, query)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-3 text-xs font-bold disabled:opacity-50"><RefreshCw size={14}/> Refresh</button>
      </header>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Saved prospects</p><p className="mt-2 text-2xl font-black text-cyan-300">{total.toLocaleString()}</p></article>
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Page</p><p className="mt-2 text-2xl font-black">{page}</p></article>
        <article className="col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:col-span-1"><p className="text-xs text-slate-400">Visible rows</p><p className="mt-2 text-2xl font-black">{rows.length}</p></article>
      </section>
      <form onSubmit={e => { e.preventDefault(); setQuery(draft); load(1, draft); }} className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900 p-3 sm:flex-row">
        <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Search advertiser name or ID" className="min-w-0 flex-1 rounded-lg bg-slate-800 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-cyan-500"/>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-xs font-black text-slate-950"><Search size={14}/> Search</button>
        <button type="button" onClick={() => { setDraft(''); setQuery(''); load(1, ''); }} className="rounded-lg bg-slate-700 px-4 py-3 text-xs font-bold">Clear</button>
      </form>
      {error && <p className="rounded-lg border border-red-900 bg-red-950 p-3 text-xs text-red-300">{error}</p>}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="bg-slate-800 text-slate-300"><tr>{['Advertiser','Category','7-day EPC','3-month EPC','Priority','Relationship','Programme'].map(x => <th key={x} className="px-4 py-3 font-bold">{x}</th>)}</tr></thead>
            <tbody>{rows.map(row => <tr key={row.advertiser_id} className="border-t border-slate-800 align-top">
              <td className="px-4 py-4"><p className="font-bold text-white">{row.advertiser_name || 'Unnamed advertiser'}</p><p className="mt-1 text-[10px] text-slate-500">CJ ID: {row.advertiser_id}</p><p className="mt-1 text-[10px] text-slate-400">{row.priority_reason || ''}</p></td>
              <td className="px-4 py-4 text-slate-300">{categories(row.category)}</td>
              <td className="px-4 py-4 tabular-nums">{money(row.seven_day_epc)}</td>
              <td className="px-4 py-4 tabular-nums">{money(row.three_month_epc)}</td>
              <td className="px-4 py-4"><span className="rounded bg-cyan-950 px-2 py-1 font-bold text-cyan-200">{row.priority_score ?? '—'}</span></td>
              <td className="px-4 py-4"><p className="text-amber-300">{row.relationship_status || 'notjoined'}</p><p className="mt-1 text-slate-400">{row.application_status || 'discovered'}</p></td>
              <td className="px-4 py-4">{row.program_url?.startsWith('https://') ? <a href={row.program_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-300 underline">Open page <ExternalLink size={12}/></a> : 'No official URL saved'}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {!rows.length && !busy && <p className="p-6 text-center text-xs text-slate-500">No prospects match this search.</p>}
        {busy && <p className="p-4 text-center text-xs text-slate-400">Loading CJ prospect records…</p>}
      </div>
      <footer className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">Showing {rows.length} of {total.toLocaleString()} saved records · 50 per page</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy || page <= 1} onClick={() => load(page - 1)} className="rounded-lg bg-slate-800 px-4 py-2 text-xs disabled:opacity-40">Previous</button>
          <button type="button" disabled={busy || rows.length === 0 || page * 50 >= total} onClick={() => load(page + 1)} className="rounded-lg bg-slate-800 px-4 py-2 text-xs disabled:opacity-40">Next</button>
        </div>
      </footer>
    </div>
  </main>;
}
