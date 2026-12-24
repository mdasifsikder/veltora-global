'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, PlusCircle, ShieldCheck, Network, KeyRound } from 'lucide-react';

const empty = { id:'', network_key:'', display_name:'', signup_url:'https://', dashboard_url:'https://', publisher_id:'', account_email:'', status:'not_connected', enabled:false, notes:'' };
const statusLabel = { not_connected:'Not connected', applied:'Application submitted', approved:'Approved', rejected:'Not approved', paused:'Paused' };
const credentialFields = {
  awin:[['api_token','Awin API access token','secret'],['publisher_id','Publisher ID','text'],['product_feed_url','Product feed URL (if issued)','url']],
  cj:[['api_token','CJ Personal Access Token (PAT)','secret'],['company_id','Publisher Company ID (CID)','text'],['promotional_property_id','Promotional Property ID (PID)','text']],
  impact:[['client_id','Impact API Client ID','text'],['client_secret','Impact API Client Secret','secret']],
  amazon_associates:[['client_id','Creators API Client ID','text'],['client_secret','Creators API Client Secret','secret'],['tracking_id','Associates Tracking ID','text'],['marketplace','Marketplace (e.g. www.amazon.com)','text']],
  ebay_partner_network:[['client_id','eBay Developer Client ID','text'],['client_secret','eBay Developer Client Secret','secret'],['campaign_id','10-digit EPN Campaign ID','text'],['marketplace','Marketplace (e.g. ebay.com)','text'],['rotation_id','Marketplace Rotation ID','text'],['tool_id','EPN Tool ID','text']],
  rakuten_advertising:[['api_token','Rakuten API access token','secret'],['publisher_id','Publisher ID','text'],['product_feed_url','Product feed URL (if issued)','url'],['report_feed_url','Reporting API URL (if issued)','url']]
};
async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type':'application/json', ...(options.headers || {}) } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Request failed');
  return result;
}

export default function OwnerNetworksPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [networks, setNetworks] = useState([]);
  const [form, setForm] = useState(empty);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [credentialStatuses, setCredentialStatuses] = useState([]);
  const [credentialTarget, setCredentialTarget] = useState(null);
  const [credentialDraft, setCredentialDraft] = useState({});
  const [replaceExistingCredentials, setReplaceExistingCredentials] = useState(false);
  const [credentialBusy, setCredentialBusy] = useState(false);
  const [ebayQuery, setEbayQuery] = useState('');
  const [ebayMarketplace, setEbayMarketplace] = useState('EBAY_US');
  const [ebayResults, setEbayResults] = useState([]);
  const [ebaySearchBusy, setEbaySearchBusy] = useState(false);
  const [cjTestBusy, setCjTestBusy] = useState(false);
  const [cjTestResult, setCjTestResult] = useState(null);
  const [cjImportBusy, setCjImportBusy] = useState(false);
  const [cjImportResult, setCjImportResult] = useState(null);

  const load = async () => {
    const [result, credentialResult] = await Promise.all([
      request('/api/admin/networks'),
      request('/api/admin/networks/credentials')
    ]);
    setNetworks(result.networks || []);
    setCredentialStatuses(credentialResult.credentials || []);
  };
  const openCredentials = network => {
    setCredentialTarget(network);
    const saved = credentialStatuses.find(item => item.network_account_id === network.id);
    const needsCiphertextRecovery = network.network_key === 'cj'
      && saved?.connection_status === 'error'
      && /Unsupported state|authenticate data|decrypt/i.test(String(saved.last_error || ''));
    setReplaceExistingCredentials(needsCiphertextRecovery);
    setCredentialDraft(network.network_key==='cj' ? { company_id:'8147498', promotional_property_id:'101951791' } : {});
    setError('');
    setNotice('');
  };
  const saveCredentials = async event => {
    event.preventDefault();
    if (!credentialTarget) return;
    setCredentialBusy(true); setError(''); setNotice('');
    try {
      await request('/api/admin/networks/credentials', {
        method:'PUT',
        body:JSON.stringify({ network_account_id:credentialTarget.id, credentials:credentialDraft, replace_existing:replaceExistingCredentials })
      });
      setCredentialTarget(null); setCredentialDraft({}); setReplaceExistingCredentials(false);
      setNotice('Encrypted credentials saved. Provider authentication is not yet verified.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setCredentialBusy(false); }
  };
  const testCJ = async () => {
    setCjTestBusy(true); setError(''); setNotice(''); setCjTestResult(null);
    try {
      const result = await request('/api/admin/networks/cj/test', { method:'POST', body:JSON.stringify({}) });
      setCjTestResult(result);
      setNotice('CJ API connection verified. '+result.feed_count+' product feeds are visible. Individual advertiser approval is still separate.');
      await load();
    } catch (err) { setError(err.message); await load().catch(()=>{}); }
    finally { setCjTestBusy(false); }
  };
  const importCJProducts = async () => {
    setCjImportBusy(true); setError(''); setNotice(''); setCjImportResult(null);
    try {
      const result = await request('/api/admin/networks/cj/import', { method:'POST', body:JSON.stringify({}) });
      setCjImportResult(result);
      setNotice(result.message || ('CJ import complete: '+result.imported+' unpublished drafts.'));
      await load();
    } catch (err) { setError(err.message); await load().catch(()=>{}); }
    finally { setCjImportBusy(false); }
  };

  const searchEbay = async event => {
    event.preventDefault();
    setEbaySearchBusy(true); setError(''); setNotice(''); setEbayResults([]);
    try {
      const result = await request('/api/admin/networks/ebay/search', {
        method:'POST',
        body:JSON.stringify({ q:ebayQuery, marketplace:ebayMarketplace })
      });
      setEbayResults(result.items || []);
      setNotice('eBay API returned '+(result.count || 0)+' products with official affiliate URLs. These are search results only; not yet added to the Veltora catalog.');
    } catch (err) { setError(err.message); }
    finally { setEbaySearchBusy(false); }
  };
  const removeCredentials = async network => {
    if (!window.confirm('Clear the encrypted API/feed credentials for '+network.display_name+'?')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await request('/api/admin/networks/credentials', {
        method:'DELETE',
        body:JSON.stringify({ network_account_id:network.id })
      });
      setNotice('Encrypted credentials cleared for '+network.display_name+'.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    request('/api/auth').then(async result => {
      if (result.authenticated) {
        setAuthenticated(true);
        await load();
      }
    }).catch(err => setError(err.message)).finally(() => setChecking(false));
  }, []);

  const save = async event => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await request('/api/admin/networks', { method:'POST', body:JSON.stringify({ network:form }) });
      setForm(empty); setShowForm(false);
      setNotice(form.id ? 'Network account updated.' : 'New network account added. Multiple accounts for the same network are supported. Approval is owner-entered and has not been independently verified by Veltora.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const toggle = async network => {
    setBusy(true); setError(''); setNotice('');
    try {
      await request('/api/admin/networks', { method:'PATCH', body:JSON.stringify({ action:'toggle', id:network.id, enabled:!network.enabled }) });
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const remove = async network => {
    if (!window.confirm('Remove this network account record? Existing product and conversion history will not be deleted.')) return;
    setBusy(true);
    try {
      await request('/api/admin/networks', { method:'PATCH', body:JSON.stringify({ action:'delete', id:network.id }) });
      await load();
      setNotice('Network account record removed. Existing product and commission history was not changed.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  if (checking) return <main className="min-h-screen bg-slate-950 p-8 text-slate-300">Checking owner session…</main>;
  if (!authenticated) return <main className="min-h-screen bg-slate-950 p-8 text-white"><div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6"><h1 className="text-xl font-bold">Owner sign-in required</h1><p className="mt-2 text-sm text-slate-400">Sign in to the private Veltora Admin Panel first, then open this page again.</p><a className="mt-4 inline-flex rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950" href="/">Back to Veltora</a></div></main>;

  return <main className="min-h-screen bg-slate-950 text-white">
    <header className="border-b border-slate-800 bg-slate-950"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5"><div><p className="text-xs font-black tracking-[.2em] text-amber-400">VELTORA GLOBAL</p><h1 className="mt-1 text-xl font-black">Multi-Network Control</h1></div><a href="/" className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs"><ArrowLeft size={15}/> Store</a></div></header>
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <section className="rounded-2xl border border-amber-700/40 bg-slate-900 p-5"><div className="flex items-center gap-3"><Network className="text-amber-400"/><h2 className="text-lg font-bold">One dashboard, multiple affiliate networks</h2></div><p className="mt-2 text-sm leading-6 text-slate-300">Manage multiple publisher accounts independently. Each network keeps its own approval status, publisher ID and enable switch. A network is not treated as connected just because its signup link is listed.</p><p className="mt-2 text-xs leading-5 text-amber-200">Security: API credentials can only be entered in the dedicated encrypted setup form. Never enter account passwords, OTPs, bank details or identity documents. Provider authentication and data sync remain separate steps.</p></section>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold">Affiliate network accounts</h2><p className="mt-1 text-xs leading-5 text-slate-400">All network accounts are listed separately below. Open each account's own API / Feed setup to save that provider's credentials. CJ, eBay, Amazon and other credentials are never interchangeable.</p></div>
          <div className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-300">Secure encrypted credential storage</div>
        </div>
      </section>
      {error && <div className="rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-900 bg-emerald-950/40 p-3 text-sm text-emerald-300">{notice}</div>}
      {(() => { const cj=networks.find(n=>n.network_key==='cj'); const saved=cj && credentialStatuses.find(s=>s.network_account_id===cj.id); const configured=Boolean(saved); const failed=saved?.connection_status==='error'; return <section className="rounded-2xl border border-amber-700/50 bg-amber-950/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm font-bold text-amber-200">CJ Affiliate — {configured ? (failed ? 'token rejected by CJ' : saved?.connection_status === 'connected' ? 'API connected and verified' : 'credentials saved') : 'credential setup'}</p><p className="mt-1 text-xs leading-5 text-slate-300">{configured ? (failed ? 'CJ rejected the saved Personal Access Token. The encrypted record is present, but this token cannot authenticate. Replace only the CJ PAT here; CID and PID are retained unless changed.' : 'Your CJ credentials are already encrypted and saved. You do not need to submit the token again. Use Test CJ API connection below to verify access.') : 'Your CJ account is already listed and approved. Open this secure form to enter the CJ PAT, CID and PID. You do not need to add CJ as a new network again.'}</p></div>
          <button type="button" onClick={()=>{if(cj) openCredentials(cj); else setError('CJ Affiliate account record was not found. Refresh the network list.');}} disabled={!cj} className="rounded-lg bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-40">{configured ? (failed ? 'Replace CJ PAT' : 'Update CJ credentials') : 'CJ token জমা দিন'}</button>
        </div>
      </section>; })()}
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Affiliate account directory</h2><p className="text-xs text-slate-400">{networks.length} account records · {new Set(networks.map(n=>n.network_key)).size} network types · {networks.filter(n=>n.enabled).length} enabled</p></div><div className="flex gap-2"><button onClick={()=>load().catch(e=>setError(e.message))} className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs"><RefreshCw size={14}/> Refresh</button><button onClick={()=>setShowForm(!showForm)} className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950"><PlusCircle size={14}/> Add network</button></div></div>
      {showForm && <form onSubmit={save} className="grid gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4 md:grid-cols-2"><h3 className="font-bold md:col-span-2">{form.id ? 'Edit affiliate account' : 'Add affiliate network / another account'}</h3><p className="text-xs text-slate-400 md:col-span-2">No fixed network limit. You can add multiple separate publisher accounts under the same network by saving each account separately.</p>
        <input required placeholder="Unique key e.g. partner_name" value={form.network_key} onChange={e=>setForm({...form,network_key:e.target.value.toLowerCase().replace(/\s+/g,'_')})} className="rounded-lg bg-slate-800 p-3 text-sm"/>
        <input required placeholder="Network display name" value={form.display_name} onChange={e=>setForm({...form,display_name:e.target.value})} className="rounded-lg bg-slate-800 p-3 text-sm"/>
        <input required type="url" placeholder="Official signup URL (HTTPS)" value={form.signup_url} onChange={e=>setForm({...form,signup_url:e.target.value})} className="rounded-lg bg-slate-800 p-3 text-sm"/>
        <input required type="url" placeholder="Publisher dashboard URL (HTTPS)" value={form.dashboard_url} onChange={e=>setForm({...form,dashboard_url:e.target.value})} className="rounded-lg bg-slate-800 p-3 text-sm"/>
        <input placeholder="Publisher ID (after approval)" value={form.publisher_id} onChange={e=>setForm({...form,publisher_id:e.target.value})} className="rounded-lg bg-slate-800 p-3 text-sm"/>
        <input type="email" placeholder="Account email (optional)" value={form.account_email} onChange={e=>setForm({...form,account_email:e.target.value})} className="rounded-lg bg-slate-800 p-3 text-sm"/>
        <select value={form.status} onChange={e=>setForm({...form,status:e.target.value,enabled:e.target.value==='approved'?form.enabled:false})} className="rounded-lg bg-slate-800 p-3 text-sm"><option value="not_connected">Not connected</option><option value="applied">Application submitted</option><option value="approved">Approved</option><option value="rejected">Not approved</option><option value="paused">Paused</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/> Enable (approved accounts only)</label>
        <textarea placeholder="Notes (no secrets or sensitive documents)" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} className="min-h-20 rounded-lg bg-slate-800 p-3 text-sm md:col-span-2"/>
        <div className="flex gap-2 md:col-span-2"><button disabled={busy} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950">{busy?'Saving…':'Save network account'}</button><button type="button" onClick={()=>{setShowForm(false);setForm(empty);}} className="rounded-lg bg-slate-700 px-4 py-2 text-sm">Cancel</button></div>
      </form>}
      <div className="grid gap-3 md:grid-cols-2">{networks.map(network=><article key={network.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{network.display_name}</h3><p className="mt-1 text-xs text-slate-400">{network.publisher_id ? 'Publisher ID: '+network.publisher_id : 'Publisher ID not added'}</p></div><span className={`rounded-full px-2 py-1 text-[10px] ${network.status==='approved'?'bg-emerald-950 text-emerald-300':'bg-slate-800 text-slate-300'}`}>{statusLabel[network.status] || network.status}</span></div>
        <p className="mt-2 text-[11px] leading-5 text-slate-400">{network.adapter_runtime?.adapter_implementation === 'active' ? 'Provider adapter active' : network.adapter_runtime?.adapter_implementation === 'partial' ? 'Provider adapter partially implemented' : network.adapter_runtime?.adapter_implementation === 'planned' ? 'Future connection slot — provider API adapter is not implemented yet' : 'No provider adapter registered'} · {network.adapter_runtime?.adapter_capabilities?.length || 0} supported operations</p>
        <div className="mt-3 flex flex-wrap gap-2"><a target="_blank" rel="noreferrer" href={network.signup_url} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs">Signup <ExternalLink size={12}/></a><a target="_blank" rel="noreferrer" href={network.dashboard_url} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs">Publisher dashboard <ExternalLink size={12}/></a></div>
        {network.account_email && <p className="mt-3 text-xs text-slate-400">Account email: {network.account_email}</p>}
        {network.notes && <p className="mt-2 whitespace-pre-wrap text-xs text-slate-400">{network.notes}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3"><span className={network.enabled?'text-xs text-emerald-300':'text-xs text-slate-500'}>{network.enabled?'Enabled for operations':'Not enabled'}</span><div className="flex flex-wrap gap-2"><button disabled={busy} onClick={()=>{setForm({...empty,...network});setShowForm(true);window.scrollTo({top:0,behavior:'smooth'});}} className="rounded-lg bg-slate-800 px-3 py-2 text-xs">Edit</button><button disabled={busy} onClick={()=>openCredentials(network)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-950 px-3 py-2 text-xs text-indigo-200"><KeyRound size={12}/> API / Feed setup</button><button disabled={busy || network.status!=='approved'} onClick={()=>toggle(network)} className="rounded-lg bg-slate-800 px-3 py-2 text-xs disabled:opacity-40">{network.enabled?'Disable':'Enable'}</button><button disabled={busy} onClick={()=>removeCredentials(network)} className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-amber-200">Clear keys</button><button disabled={busy} onClick={()=>remove(network)} className="rounded-lg bg-red-950 px-3 py-2 text-xs text-red-300">Remove</button></div></div>
        <p className="mt-2 text-[10px] text-slate-500">{(() => { const saved=credentialStatuses.find(s=>s.network_account_id===network.id); return saved ? 'Encrypted credentials saved · '+(({connected:'API connected and verified',not_tested:'credentials saved · not tested',configured:'credentials saved · not tested',error:'connection error',revoked:'access revoked'}[saved.connection_status]) || 'status unknown')+(saved.last_tested_at ? ' · last checked '+new Date(saved.last_tested_at).toLocaleString() : '') : 'No API/feed credentials saved'; })()}</p>
        {(() => { const saved=credentialStatuses.find(s=>s.network_account_id===network.id); return saved?.last_error ? <p role="status" className="mt-2 rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-2 text-xs leading-5 text-red-300">Connection issue: {saved.last_error}</p> : null; })()}
        {network.network_key==='ebay_partner_network' && <section className="mt-4 rounded-xl border border-slate-700 bg-slate-950/70 p-4">
          <h4 className="text-sm font-bold">eBay live product API test</h4>
          <p className="mt-1 text-[11px] leading-5 text-slate-400">This test belongs only to this eBay account. Save eBay Developer Client ID, Client Secret and EPN Campaign ID in API / Feed setup first. The account must be approved and enabled. Results are not published automatically.</p>
          <form onSubmit={searchEbay} className="mt-3 flex flex-wrap gap-2">
            <input required minLength={2} value={ebayQuery} onChange={e=>setEbayQuery(e.target.value)} placeholder="Search eBay products" className="min-w-[180px] flex-1 rounded-lg bg-slate-800 p-3 text-sm"/>
            <select value={ebayMarketplace} onChange={e=>setEbayMarketplace(e.target.value)} className="rounded-lg bg-slate-800 p-3 text-sm">
              <option value="EBAY_US">United States</option><option value="EBAY_GB">United Kingdom</option><option value="EBAY_DE">Germany</option><option value="EBAY_AU">Australia</option><option value="EBAY_CA">Canada</option><option value="EBAY_FR">France</option><option value="EBAY_IT">Italy</option><option value="EBAY_ES">Spain</option>
            </select>
            <button disabled={ebaySearchBusy || network.status!=='approved' || !network.enabled || !credentialStatuses.some(c=>c.network_account_id===network.id && c.connection_status==='connected')} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40">{ebaySearchBusy?'Searching…':'Test eBay API'}</button>
          </form>
          {network.status!=='approved' || !network.enabled ? <p className="mt-2 text-[11px] text-amber-300">eBay account is not approved and enabled yet. Save the real approval status before testing.</p> : null}
          {ebayResults.length>0 && <div className="mt-4 grid gap-2 md:grid-cols-2">{ebayResults.map(item=><article key={item.itemId} className="rounded-xl border border-slate-700 p-3"><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs text-slate-400">{item.price?.value ? item.price.value+' '+(item.price.currency||'') : 'Price not provided'} · {item.condition}</p><a href={item.affiliateUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-amber-300 underline">Open official affiliate listing</a></article>)}</div>}
        </section>}
        {network.network_key==='cj' && <div className="mt-3"><button disabled={cjTestBusy || !credentialStatuses.some(s=>s.network_account_id===network.id)} onClick={testCJ} className="rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">{cjTestBusy?'Testing CJ API…':'Test CJ API connection'}</button><p className="mt-1 text-[10px] text-slate-500">Read-only test: verifies PAT/CID access to CJ Product Feed API. Does not apply to advertiser programs or publish products.</p></div>}
        {network.network_key==='cj' && <div className="mt-3"><a href="/owner-networks/cj" className="inline-flex rounded-lg bg-indigo-900 px-3 py-2 text-xs font-semibold text-indigo-100">Discover joined advertisers & feeds</a><p className="mt-1 text-[10px] text-slate-500">Read-only advertiser approval and feed discovery. Does not import or publish products.</p></div>}
        {network.network_key==='cj' && <div className="mt-3 rounded-xl border border-slate-700 p-3">
          <p className="text-xs font-semibold text-slate-200">Approved CJ product import</p>
          <p className="mt-1 text-[10px] leading-5 text-slate-400">Imports up to 25 products from joined, active advertiser programs only. Products remain unpublished drafts for review; no unapproved program or unverified commission is used.</p>
          <button disabled={cjImportBusy || credentialStatuses.find(s=>s.network_account_id===network.id)?.connection_status!=='connected'} onClick={importCJProducts} className="mt-2 rounded-lg bg-indigo-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">{cjImportBusy?'Checking approved programs…':'Import up to 25 approved CJ products as drafts'}</button>
          {cjImportResult && <div className="mt-2 text-[11px] text-slate-300">Joined active advertisers: {cjImportResult.joined_advertisers ?? 0} · Imported drafts: {cjImportResult.imported ?? 0} · Skipped: {cjImportResult.skipped ?? 0} · Published: 0</div>}
        </div>}
        {network.network_key==='cj' && cjTestResult && <div className="mt-3 rounded-xl border border-slate-700 p-3"><p className="text-xs font-semibold text-emerald-300">CJ API connected · {cjTestResult.feed_count} feeds available</p><p className="mt-1 text-[10px] text-slate-400">Showing up to {cjTestResult.returned_feed_count} feed records. {cjImportResult?.imported ? cjImportResult.imported+' products imported as unpublished drafts.' : 'Products are not imported or published yet.'}</p>{cjTestResult.feeds?.slice(0,5).map((feed,i)=><p key={feed.advertiser_id+'-'+i} className="mt-2 text-xs text-slate-300">{feed.advertiser_name || 'Advertiser'} · {feed.feed_name || 'Product feed'} · {feed.product_count} products</p>)}</div>}
      </article>)}</div>
      {!networks.length && <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-center text-sm text-slate-400">No network records loaded. Apply the database migration and refresh.</div>}
      {credentialTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"><form onSubmit={saveCredentials} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5"><div><h2 className="text-lg font-bold">Secure API / Feed setup · {credentialTarget.display_name}</h2><p className="mt-1 text-xs leading-5 text-slate-400">Credentials are encrypted on the server before storage. They are never returned to this screen after saving. Enter only official provider-issued values. Never enter your account password, email OTP or bank details.</p></div>
        {(credentialFields[credentialTarget.network_key] || [['api_token','Provider API token','secret'],['product_feed_url','Official product feed URL','url']]).map(([key,label,type])=><label key={key} className="block text-xs font-semibold text-slate-300">{label}<input required={key==='api_token'||key==='client_id'||key==='campaign_id'||key==='company_id'||key==='promotional_property_id'} type={type==='secret'?'password':type==='url'?'url':'text'} autoComplete="off" value={credentialDraft[key]||''} onChange={e=>setCredentialDraft({...credentialDraft,[key]:e.target.value})} className="mt-1 w-full rounded-lg bg-slate-800 p-3 text-sm" placeholder={type==='secret'?'Paste provider-issued secret here':'Enter provider-issued value'}/></label>)}
        {replaceExistingCredentials && credentialTarget.network_key==='cj' && <p className="rounded-lg border border-red-800/70 bg-red-950/40 p-3 text-[11px] leading-5 text-red-200"><strong>Credential recovery required:</strong> the old encrypted CJ credential cannot be decrypted with the current vault key. It cannot be recovered from Veltora. Enter a fresh CJ PAT and confirm the CID/PID below; this form will replace the unreadable encrypted record and then allow a new connection test.</p>}
        <p className="rounded-lg border border-amber-800/50 bg-amber-950/30 p-3 text-[11px] leading-5 text-amber-200">Saving encrypts the values. For CJ, after saving, close this window and use “Test CJ API connection” on the CJ account card. Never paste these values into chat or GitHub.</p>
        <label className="flex items-start gap-2 rounded-lg border border-red-900/70 bg-red-950/30 p-3 text-[11px] leading-5 text-red-200"><input type="checkbox" checked={replaceExistingCredentials} onChange={e=>setReplaceExistingCredentials(e.target.checked)} className="mt-1"/><span><strong>Replace old encrypted credentials</strong> — use only when the previous encryption key is unavailable or corrupted. Existing saved credential fields will not be preserved; enter every required field again.</span></label>
        <div className="flex gap-2"><button disabled={credentialBusy} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950">{credentialBusy?'Encrypting…':'Encrypt and save'}</button><button type="button" onClick={()=>{setCredentialTarget(null);setCredentialDraft({});}} className="rounded-lg bg-slate-700 px-4 py-2 text-sm">Cancel</button></div>
      </form></div>}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs leading-6 text-slate-400"><p className="flex items-center gap-2 font-bold text-slate-200"><ShieldCheck size={15}/> Honest connection status</p><p className="mt-2">“Approved” is an owner-entered account status, not a live verification from the affiliate provider. “Enabled” currently controls Veltora's internal network registry only. Product feed imports, click tracking templates, conversion postbacks and OAuth/API sync are separate integrations and must be implemented and tested provider by provider.</p></div>
    </div>
  </main>;
}
