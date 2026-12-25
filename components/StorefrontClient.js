'use client';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Search, ExternalLink, Sparkles, ShieldCheck, Globe2, Menu, X } from 'lucide-react';
import AdSenseBanner from './AdSenseBanner';

import catalogCategories from '../lib/catalog-categories.cjs';
const { CATEGORIES, categoryMatches } = catalogCategories;
const COUNTRY_CODES='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const MARKET_OPTIONS=COUNTRY_CODES.map(code=>[code,displayCountryName(code)]).sort((a,b)=>a[1].localeCompare(b[1]));
function normalizeSearch(value){return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();}
function displayCountryName(code){
 if(!/^[A-Z]{2}$/.test(String(code||'')))return 'Select your country';
 try{return new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code;}catch{return code;}
}
function displayMarketEvidence(product,countryCode){
 const note=String(product.market_delivery_note||'');
 if(note.startsWith('CJ Product Feed API exact-product response:')) return 'Seller-feed country eligibility confirmed · check stock and delivery with seller.';
 return note||('Seller-verified availability · '+displayCountryName(countryCode));
}
function displayMarketPrice(product){
 const localAmount=Number(product.market_price),localCurrency=String(product.market_currency||'');
 if(product.market_price!=null&&Number.isFinite(localAmount)&&/^[A-Z]{3}$/.test(localCurrency)){
  try{return new Intl.NumberFormat(undefined,{style:'currency',currency:localCurrency}).format(localAmount);}catch{}
 }
 const feedAmount=Number(product.feed_price),feedCurrency=String(product.feed_currency||'');
 if(product.feed_price!=null&&Number.isFinite(feedAmount)&&feedAmount>0&&/^[A-Z]{3}$/.test(feedCurrency)){
  try{return 'Seller listing: '+new Intl.NumberFormat(undefined,{style:'currency',currency:feedCurrency}).format(feedAmount);}catch{}
 }
 return 'Check seller price';
}
const FALLBACK='https://placehold.co/600x450/e2e8f0/64748b?text=Product+image+not+available';
export default function Storefront({ initialProducts = [], initialCatalogLoaded = false, initialMarket = '', initialCatalogMessage = '', initialNextCursor = null, initialHasMore = false }){
 const [products,setProducts]=useState(initialProducts),[loading,setLoading]=useState(false),[query,setQuery]=useState(''),[category,setCategory]=useState('All'),[partnerFilter,setPartnerFilter]=useState('All'),[sortBy,setSortBy]=useState('newest'),[error,setError]=useState(''),[catalogMessage,setCatalogMessage]=useState(initialCatalogMessage),[checkoutProduct,setCheckoutProduct]=useState(null),[menuOpen,setMenuOpen]=useState(false),[marketCountry,setMarketCountry]=useState(initialMarket),[countrySearch,setCountrySearch]=useState(''),[marketResolved,setMarketResolved]=useState(true),[networkProducts,setNetworkProducts]=useState([]),[networkLoading,setNetworkLoading]=useState(false),[networkMessage,setNetworkMessage]=useState(''),[networkError,setNetworkError]=useState(''),[serverSearchResults,setServerSearchResults]=useState(null),[serverSearchTerm,setServerSearchTerm]=useState(''),[serverSearchLoading,setServerSearchLoading]=useState(false),[verifiedCategories,setVerifiedCategories]=useState([]),[visibleCount,setVisibleCount]=useState(24),[nextCursor,setNextCursor]=useState(initialNextCursor),[hasMore,setHasMore]=useState(initialHasMore),[loadingMore,setLoadingMore]=useState(false);
 const initialMarketRef=useRef(initialMarket),manualMarketRef=useRef(false);
 const visibleMarketOptions=useMemo(()=>{const term=normalizeSearch(countrySearch);if(!term)return MARKET_OPTIONS;return MARKET_OPTIONS.filter(([code,label])=>normalizeSearch(label).includes(term)||code.toLowerCase().includes(term));},[countrySearch]);
 useEffect(()=>{if(initialCatalogLoaded&&Array.isArray(initialProducts))return;let live=true;(async()=>{
  setLoading(true);
  try{
   const response=await fetch('/api/storefront-products',{cache:'no-store'});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload.error||'Product catalog is temporarily unavailable.');
   if(!live)return;
   const detected=String(payload.market_code||'');
   const rows=Array.isArray(payload.products)?payload.products:[];
   setCatalogMessage(String(payload.catalog_message||''));
   if(!manualMarketRef.current){
    setNextCursor(payload.next_cursor||null);setHasMore(payload.has_more===true);
    if(/^[A-Z]{2}$/.test(detected)){initialMarketRef.current=detected;setMarketCountry(detected);}
    setProducts(rows);
    if(/^[A-Z]{2}$/.test(detected)&&payload.discovery_only!==true){
     window.dataLayer=window.dataLayer||[];
     window.dataLayer.push({event:'view_item_list',ecommerce:{item_list_id:'veltora_catalog_'+detected.toLowerCase(),item_list_name:'Veltora Global Catalog - '+detected,items:rows.slice(0,100).map((p,index)=>({item_id:String(p.id),item_name:p.title,item_category:p.category||'Featured',item_brand:p.partner_name||'Partner seller',index}))}});
    }
   }
  }catch(err){if(live&&!manualMarketRef.current){setError(err.message||'Product catalog is temporarily unavailable.');setProducts([]);}}
  finally{if(live){setMarketResolved(true);setLoading(false);}}
 })();return()=>{live=false;};},[initialProducts,initialCatalogLoaded]);
 useEffect(()=>{let live=true;(async()=>{
  if(!marketResolved)return;
  if(!/^[A-Z]{2}$/.test(marketCountry)){setProducts(current=>current.some(product=>product.discovery_only===true)?current:[]);setCatalogMessage(current=>current||'Browse the global catalog, then choose a country to check verified seller availability.');setLoading(false);return;}
  if(initialMarketRef.current===marketCountry){initialMarketRef.current='';return;}
  setLoading(true);setError('');
  try{
   const response=await fetch('/api/storefront-products?country='+encodeURIComponent(marketCountry));
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload.error||'Product catalog is temporarily unavailable.');
   if(!live)return;
   const rows=Array.isArray(payload.products)?payload.products:[];
   setCatalogMessage(String(payload.catalog_message||''));
   setNextCursor(payload.next_cursor||null);setHasMore(payload.has_more===true);setVisibleCount(24);
   setProducts(rows);
   if(payload.discovery_only!==true){
    window.dataLayer=window.dataLayer||[];
    window.dataLayer.push({event:'view_item_list',ecommerce:{item_list_id:'veltora_catalog_'+marketCountry.toLowerCase(),item_list_name:'Veltora Global Catalog - '+marketCountry,items:rows.slice(0,100).map((p,index)=>({item_id:String(p.id),item_name:p.title,item_category:p.category||'Featured',item_brand:p.partner_name||'Partner seller',index}))}});
   }
  }catch(err){if(live){setError(err.message||'Product catalog is temporarily unavailable.');setProducts([]);}}
  finally{if(live)setLoading(false);}
 })();return()=>{live=false;};},[marketCountry,marketResolved]);
 useEffect(()=>{let live=true;const controller=new AbortController();
  if(!marketResolved||! /^[A-Z]{2}$/.test(marketCountry)){setVerifiedCategories([]);return()=>{live=false;controller.abort();};}
  (async()=>{try{
   const response=await fetch('/api/storefront-categories?country='+encodeURIComponent(marketCountry),{cache:'no-store',signal:controller.signal});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error('Catalog categories unavailable');
   if(live)setVerifiedCategories(Array.isArray(payload.categories)?payload.categories:[]);
  }catch(error){if(live&&!controller.signal.aborted)setVerifiedCategories([]);}})();
  return()=>{live=false;controller.abort();};
 },[marketCountry,marketResolved]);
 const dynamicCategories=useMemo(()=>{
  const discovered=[...verifiedCategories.map(item=>String(item.category_path||'').trim()),...products,...networkProducts]
   .map(product=>typeof product==='string'?product:String(product.category||'').trim())
   .filter(category=>category&&category.toLocaleLowerCase()!=='other');
  const categories=new Set(CATEGORIES.filter(category=>category!=='All'));
  for(const category of discovered)categories.add(category);
  return ['All',...Array.from(categories).sort((a,b)=>{
   const ai=CATEGORIES.indexOf(a),bi=CATEGORIES.indexOf(b);
   if(ai>0&&bi>0)return ai-bi;
   if(ai>0)return -1;
   if(bi>0)return 1;
   return a.localeCompare(b);
  })];
 },[products,networkProducts,verifiedCategories]);
 const partnerOptions=useMemo(()=>['All',...Array.from(new Set(products.map(p=>p.partner_name).filter(Boolean))).sort((a,b)=>a.localeCompare(b))],[products]);
 const filtered=useMemo(()=>{const q=normalizeSearch(query);const source=q.length>=2&&serverSearchTerm===marketCountry+'|'+query.trim()&&Array.isArray(serverSearchResults)?serverSearchResults:products;const rows=source.filter(p=>categoryMatches(p.category,category)&&(partnerFilter==='All'||p.partner_name===partnerFilter)&&(!q||(q.length>=2&&serverSearchTerm===marketCountry+'|'+query.trim()&&Array.isArray(serverSearchResults))||[p.title,p.description,p.category,p.partner_name].some(v=>normalizeSearch(v).includes(q))));return rows.sort((a,b)=>sortBy==='az'?String(a.title||'').localeCompare(String(b.title||'')):new Date(b.created_at||0)-new Date(a.created_at||0));},[products,serverSearchResults,serverSearchTerm,category,partnerFilter,query,sortBy,marketCountry]);
 const visibleProducts=useMemo(()=>filtered.slice(0,visibleCount),[filtered,visibleCount]);
 useEffect(()=>{setVisibleCount(24);},[query,category,partnerFilter,sortBy,marketCountry]);
 useEffect(()=>{
  const term=query.trim();
  if(!marketResolved||loading||!marketCountry||term.length<2){
   if(term.length<2||(filtered.length>0&&serverSearchTerm!==marketCountry+'|'+term)){setServerSearchResults(null);setServerSearchTerm('');}
   setServerSearchLoading(false);
   return;
  }
  if(serverSearchTerm===marketCountry+'|'+term){setServerSearchLoading(false);return;}
  const controller=new AbortController();
  setServerSearchLoading(true);
  const debounce=setTimeout(async()=>{
   try{
    const response=await fetch('/api/smart-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:term,market:marketCountry}),signal:controller.signal});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Indexed catalog search is temporarily unavailable.');
    if(!controller.signal.aborted){setServerSearchResults(Array.isArray(data.products)?data.products:[]);setServerSearchTerm(marketCountry+'|'+term);}
   }catch{
    if(!controller.signal.aborted){setServerSearchResults(null);setServerSearchTerm(marketCountry+'|'+term);}
   }finally{if(!controller.signal.aborted)setServerSearchLoading(false);}
  },180);
  return()=>{clearTimeout(debounce);controller.abort();};
 },[query,marketCountry,marketResolved,loading,filtered.length,serverSearchTerm,serverSearchResults]);
 useEffect(()=>{
  const term=query.trim();
  if(!marketResolved||loading||!marketCountry||filtered.length>0||serverSearchLoading||(term.length>=2&&serverSearchTerm!==marketCountry+'|'+term)||(term.length<2&&category==='All')){
   if(filtered.length>0||(term.length<2&&category==='All')){setNetworkProducts([]);setNetworkMessage('');setNetworkError('');}
   setNetworkLoading(false);
   return;
  }
  setNetworkProducts([]);setNetworkMessage('');setNetworkError('');
  const controller=new AbortController();
  let timedOut=false;
  const debounce=setTimeout(async()=>{
   setNetworkLoading(true);setNetworkError('');setNetworkMessage('');setNetworkProducts([]);
   const timeout=setTimeout(()=>{timedOut=true;controller.abort();},12000);
   try{
    const response=await fetch('/api/network-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:term,category,market:marketCountry}),signal:controller.signal});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Partner network search is temporarily unavailable.');
    setNetworkProducts(Array.isArray(data.products)?data.products:[]);
    setNetworkMessage(data.message||'Network search completed.');
   }catch(err){
    if(!controller.signal.aborted)setNetworkError(err.message||'Partner network search failed.');
    else if(timedOut)setNetworkError('Partner network search is taking longer than expected. Your catalog results remain available.');
   }finally{
    clearTimeout(timeout);
    if(!controller.signal.aborted||timedOut)setNetworkLoading(false);
   }
  },450);
  return()=>{clearTimeout(debounce);controller.abort();};
 },[query,category,marketCountry,marketResolved,filtered.length,loading,serverSearchLoading,serverSearchTerm]);
 async function loadMoreProducts(){
  if(!hasMore||loadingMore||!marketCountry)return;
  setLoadingMore(true);
  try{
   const params=new URLSearchParams({country:marketCountry,limit:'48'});
   if(category!=='All')params.set('category',category);
   if(nextCursor?.created_at&&nextCursor?.id){params.set('before_created_at',nextCursor.created_at);params.set('before_id',nextCursor.id);}
   const response=await fetch('/api/storefront-products?'+params.toString(),{cache:'no-store'});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload.error||'More products could not be loaded.');
   const rows=Array.isArray(payload.products)?payload.products:[];
   setProducts(current=>{const known=new Set(current.map(item=>item.id));return [...current,...rows.filter(item=>!known.has(item.id))];});
   setNextCursor(payload.next_cursor||null);setHasMore(payload.has_more===true);
  }catch(err){setError(err.message||'More products could not be loaded.');}
  finally{setLoadingMore(false);}
 }
 function submitSearch(event){
  event.preventDefault();
  document.getElementById('catalog-results')?.scrollIntoView({behavior:'smooth',block:'nearest'});
 }
 const embedded=p=>{try{const u=new URL(p.checkout_url);return p.checkout_embed_enabled===true&&u.protocol==='https:'&&u.origin!==window.location.origin;}catch{return false;}};
 return <main className="min-h-screen overflow-hidden bg-[#fafaf9] text-[#1c2430]">
  
  <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 text-slate-900 backdrop-blur-xl">
   <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
    <a href="/" aria-label="Veltora Global home" className="flex shrink-0 items-center"><img src="/veltora-global-logo.svg" alt="Veltora Global — Shop Smart, Live Better" width="228" height="54" className="h-12 w-auto max-w-[190px] object-contain sm:max-w-[228px]" fetchPriority="high"/></a>
    <nav className="hidden items-center gap-8 text-sm font-semibold text-slate-600 md:flex"><a href="#catalog" className="transition hover:text-[#2457e6]">Discover</a><a href="/guides" className="transition hover:text-[#2457e6]">Buying guides</a><a href="#why-veltora" className="transition hover:text-[#2457e6]">Why Veltora</a><a href="/policies" className="transition hover:text-[#2457e6]">How it works</a></nav>
    <a href="#catalog" className="hidden rounded-xl bg-[#2457e6] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-[#1744c7] sm:inline-flex">Explore products <ExternalLink size={14} className="ml-2"/></a>
    <button type="button" onClick={()=>setMenuOpen(v=>!v)} aria-expanded={menuOpen} aria-controls="mobile-navigation" aria-label={menuOpen?'Close navigation':'Open navigation'} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 md:hidden">{menuOpen?<X size={18}/>:<Menu size={18}/>}</button>
   </div>
   {menuOpen&&<nav id="mobile-navigation" aria-label="Mobile navigation" className="absolute left-0 right-0 top-full border-b border-slate-200 bg-white px-5 py-4 shadow-lg md:hidden"><div className="mx-auto flex max-w-7xl flex-col gap-1 text-sm font-semibold text-slate-700"><a onClick={()=>setMenuOpen(false)} href="#catalog" className="rounded-lg px-3 py-3 hover:bg-slate-50">Discover</a><a onClick={()=>setMenuOpen(false)} href="#why-veltora" className="rounded-lg px-3 py-3 hover:bg-slate-50">Why Veltora</a><a onClick={()=>setMenuOpen(false)} href="/policies" className="rounded-lg px-3 py-3 hover:bg-slate-50">How it works</a><a onClick={()=>setMenuOpen(false)} href="/about" className="rounded-lg px-3 py-3 hover:bg-slate-50">About</a><a onClick={()=>setMenuOpen(false)} href="/contact" className="rounded-lg px-3 py-3 hover:bg-slate-50">Contact</a><a onClick={()=>setMenuOpen(false)} href="/guides" className="rounded-lg px-3 py-3 hover:bg-slate-50">Buying guides</a><a onClick={()=>setMenuOpen(false)} href="#catalog" className="mt-2 rounded-xl bg-[#2457e6] px-4 py-3 text-center text-xs font-bold text-white">Explore products</a></div></nav>}
  </header>
  <section className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_82%_8%,rgba(53,117,255,.42),transparent_35%),linear-gradient(125deg,#071329_0%,#10254a_52%,#102f54_100%)] text-white">
   <div className="pointer-events-none absolute inset-0 -z-10"><div className="absolute -right-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-blue-500/25 blur-3xl"/><div className="absolute -bottom-56 left-1/4 h-[30rem] w-[30rem] rounded-full bg-cyan-300/10 blur-3xl"/><div className="absolute inset-0 opacity-[.08]" style={{backgroundImage:'linear-gradient(rgba(255,255,255,.35) 1px, transparent 1px),linear-gradient(90deg,rgba(255,255,255,.35) 1px, transparent 1px)',backgroundSize:'44px 44px'}}/></div>
   <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-24">
    <div className="relative z-10">
     <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200/20 bg-blue-300/10 px-3.5 py-2 text-[10px] font-bold uppercase tracking-[.2em] text-blue-100"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/> A clearer way to discover products</div>
     <h1 className="max-w-3xl text-[2.7rem] font-black leading-[1.02] tracking-[-.06em] sm:text-6xl lg:text-[4.35rem]">Discover better.<br/><span className="bg-gradient-to-r from-[#a9c4ff] via-[#8ee5ed] to-white bg-clip-text text-transparent">Choose with confidence.</span></h1>
     <p className="mt-6 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">Veltora Global is an independent product discovery platform. Explore useful finds from independent sellers, compare the details that matter, and choose where to shop—with the seller in control of checkout.</p>
     <div className="mt-8 flex flex-wrap gap-3"><a href="#catalog" className="inline-flex items-center gap-3 rounded-xl bg-white px-6 py-3.5 text-sm font-extrabold text-[#102044] shadow-xl shadow-blue-950/30 transition hover:-translate-y-0.5 hover:bg-blue-50">Explore discovery <ExternalLink size={15}/></a><a href="/guides" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[.06] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/10">Read buying guides <span aria-hidden="true">→</span></a></div>
     <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-slate-300"><span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-300"/> Clear seller information</span><span className="inline-flex items-center gap-2"><Globe2 size={15} className="text-blue-200"/> Country-aware discovery</span><span className="inline-flex items-center gap-2"><Sparkles size={15} className="text-cyan-200"/> Seller-managed checkout</span></div>
    </div>
    <div className="relative mx-auto w-full max-w-[35rem]">
     <div className="absolute -inset-8 rounded-[3rem] bg-cyan-300/15 blur-3xl"/>
     <div className="relative grid grid-cols-[1.08fr_.92fr] gap-3 sm:gap-4">
      <div className="relative min-h-[23rem] overflow-hidden rounded-[2rem] border border-white/15 bg-[#dce8f5] shadow-2xl sm:min-h-[29rem]">
       <img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=85" alt="Modern red sneaker product inspiration" className="absolute inset-0 h-full w-full object-cover"/>
       <div className="absolute inset-0 bg-gradient-to-t from-[#071329]/90 via-[#071329]/5 to-transparent"/>
       <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7"><span className="inline-flex rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-white backdrop-blur">Curated discoveries</span><h2 className="mt-3 max-w-xs text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl">Good finds.<br/>Clear choices.</h2><p className="mt-2 max-w-xs text-xs leading-5 text-white/75">Explore products and decide with confidence.</p></div>
      </div>
      <div className="grid min-h-[23rem] grid-rows-2 gap-3 sm:min-h-[29rem] sm:gap-4">
       <div className="relative overflow-hidden rounded-[1.7rem] border border-white/15 bg-[#e9e2d8] shadow-xl"><img src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=85" alt="Minimal modern wristwatch" className="h-full w-full object-cover"/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-4 pt-12"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/75">Everyday essentials</p><p className="mt-1 text-sm font-extrabold text-white">Style that lasts</p></div></div>
       <div className="relative overflow-hidden rounded-[1.7rem] border border-white/15 bg-[#d9e4e9] shadow-xl"><img src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=85" alt="Premium headphones" className="h-full w-full object-cover"/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/75">Tech & lifestyle</p><p className="mt-1 text-sm font-extrabold text-white">Made for your day</p></div></div>
      </div>
      <div className="absolute -bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-2xl border border-white/70 bg-white px-4 py-3 text-slate-900 shadow-2xl sm:bottom-5 sm:left-[-1.5rem] sm:translate-x-0"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e9f1ff] text-[#2457e6]"><Globe2 size={18}/></span><span><span className="block text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">One global destination</span><span className="block text-xs font-extrabold">Discover across markets</span></span></div>
     </div>
    </div>
   </div>
   </section>
  <section className="mx-auto max-w-7xl px-5 py-14 sm:py-16 lg:px-8" id="catalog"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div className="flex min-w-0 flex-col gap-3"><div><div className="flex flex-wrap items-center gap-2"><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-500">Our collection</p><span className="h-1 w-1 rounded-full bg-slate-300"/><span className="text-[11px] text-slate-400">Independent sellers</span></div><h2 className="mt-2 text-3xl font-black tracking-[-.045em] text-slate-950 sm:text-4xl">Find your next favourite</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Browse products from our partner sellers.</p></div><AdSenseBanner /></div><form role="search" onSubmit={submitSearch} className="relative w-full sm:max-w-md"><label htmlFor="catalog-search" className="sr-only">Search products, details, categories and sellers</label><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-slate-400" size={17}/><input id="catalog-search" type="search" autoComplete="off" spellCheck="false" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products, details or sellers…" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-11 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"/>{query&&<button type="button" onClick={()=>{setQuery("");setNetworkProducts([]);setNetworkMessage("");setNetworkError("");}} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900">Clear</button>}</form></div>
   <div className="mt-7 overflow-hidden rounded-[1.6rem] border border-[#dbe5f4] bg-gradient-to-br from-white via-[#f6f9ff] to-[#edf4ff] p-4 shadow-[0_16px_40px_rgba(30,64,175,.07)] sm:p-5">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
     <div className="flex items-start gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e4edff] text-[#2457e6]"><Globe2 size={21}/></span>
      <div><p className="text-sm font-extrabold tracking-tight text-slate-950">Choose your shopping country</p><p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">Type a country name or its 2-letter code to find it instantly. Product availability is checked for the selected market.</p></div>
     </div>
     <div className="grid w-full gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(190px,.8fr)] lg:max-w-[560px]">
      <label className="relative block"><span className="sr-only">Search countries</span><Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type="search" autoComplete="off" value={countrySearch} onChange={e=>setCountrySearch(e.target.value)} placeholder="Search country… e.g. Bangladesh" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#2457e6] focus:ring-4 focus:ring-blue-500/10"/></label>
      <label className="block"><span className="sr-only">Choose a country from search results</span><select aria-label="Choose shopping country" value={marketCountry} onChange={e=>{manualMarketRef.current=true;setMarketCountry(e.target.value);setCountrySearch('');}} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#2457e6] focus:ring-4 focus:ring-blue-500/10">{!marketCountry&&<option value="">Select a country</option>}{marketCountry&&!MARKET_OPTIONS.some(([code])=>code===marketCountry)&&<option value={marketCountry}>{displayCountryName(marketCountry)}</option>}{visibleMarketOptions.length===0?<option value="" disabled>No matching country found</option>:visibleMarketOptions.map(([code,label])=><option key={code} value={code}>{label} ({code})</option>)}</select></label>
     </div>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-blue-100/80 pt-3">
     <span className="mr-1 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">Popular</span>
     {['BD','US','GB','JP'].map(code=><button key={code} type="button" onClick={()=>{manualMarketRef.current=true;setMarketCountry(code);setCountrySearch('');}} className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${marketCountry===code?'border-[#2457e6] bg-[#2457e6] text-white':'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#2457e6]'}`}>{displayCountryName(code)}</button>)}
     {marketCountry&&<span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700"><ShieldCheck size={13}/> Market: {displayCountryName(marketCountry)}</span>}
    </div>
   </div>
   <div className="mt-7 flex gap-2 overflow-x-auto rounded-2xl bg-slate-100/80 p-2 pb-3">{dynamicCategories.map(c=><button key={c} onClick={()=>setCategory(c)} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition ${category===c?'bg-[#2457e6] text-white shadow-md shadow-blue-600/20':'border border-transparent bg-white text-slate-600 hover:border-blue-200 hover:text-[#2457e6]'}`}>{c}</button>)}</div>
   <div id="catalog-results" className="mt-2 flex flex-wrap items-center gap-2">
    <select aria-label="Filter by seller" value={partnerFilter} onChange={e=>setPartnerFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">{partnerOptions.map(p=><option key={p} value={p}>{p==='All'?'All sellers':p}</option>)}</select>
    <select aria-label="Sort products" value={sortBy} onChange={e=>setSortBy(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"><option value="newest">Newest first</option><option value="az">Name A–Z</option></select>
    <button onClick={()=>{setQuery('');setCategory('All');setPartnerFilter('All');setSortBy('newest');}} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">Clear filters</button>
    <span aria-live="polite" className="ml-auto text-xs text-slate-500">{filtered.length} {filtered.length===1?"matching product":"matching products"}</span>
   </div>
   {loading?<div className="py-20 text-center text-sm text-slate-500">Loading catalog…</div>:error?<div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">{error}</div>:filtered.length===0?<div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center sm:p-12"><p className="text-xl font-semibold tracking-tight text-slate-900">{products.length===0?(marketCountry?'No verified products are available for this market yet':'Choose a shopping market to begin'): 'No products match these filters'}</p><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">{products.length===0?(catalogMessage||'Veltora lists products only when genuine seller details, affiliate tracking links and country-specific availability are verified. No sample products are shown. Explore our independent shopping guides while verified offers are being connected.'):'Try another search or clear the filters. Search results update instantly as you type; connected partner-network checks run only when no verified catalog match is available.'}</p><div className="mt-5 flex flex-wrap justify-center gap-3"><button type="button" onClick={()=>{setQuery('');setCategory('All');setPartnerFilter('All');setSortBy('newest');}} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700">Clear filters</button><a href="/guides" className="rounded-xl bg-[#2457e6] px-4 py-2.5 text-xs font-bold text-white">Read shopping guides</a></div></div>:<div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visibleProducts.map(p=><article key={p.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,.035)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_12px_28px_rgba(15,23,42,.08)]"><div className="aspect-[4/3] overflow-hidden bg-slate-100"><img src={p.image_url||FALLBACK} alt={p.title} loading="lazy" decoding="async" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src=FALLBACK;}} className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/></div><div className="p-5"><div className="flex items-center justify-between gap-2"><span className="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-bold text-indigo-700">{p.category||'Featured'}</span><span className="text-[10px] font-semibold text-slate-400">{p.partner_name||'Partner seller'}</span></div><h3 className="mt-3 text-lg font-extrabold">{p.discovery_only===true?<span>{p.title}</span>:<a href={`/product/${p.id}?market=${marketCountry}`} className="transition hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500">{p.title}</a>}</h3><p className="mt-2 min-h-10 text-sm leading-6 text-slate-500">{p.description||'View product details and current availability at the seller website.'}</p><div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><div><p className="text-xs font-bold text-slate-900">{p.discovery_only===true?'Country availability varies':displayMarketPrice(p)}</p><p className="mt-1 max-w-44 text-[10px] text-slate-400">{p.discovery_only===true?'Choose a country to check verified seller offers':displayMarketEvidence(p,marketCountry)}</p></div>{p.discovery_only===true?<span aria-disabled="true" title="No purchase link is shown until this country has verified availability" className="inline-flex items-center rounded-xl bg-slate-100 px-3 py-3 text-center text-[10px] font-bold text-slate-500">Check country</span>:<button type="button" onClick={()=>{window.dataLayer=window.dataLayer||[];window.dataLayer.push({event:'select_item',ecommerce:{item_list_id:'veltora_catalog',item_list_name:'Veltora Global Catalog',items:[{item_id:String(p.id),item_name:p.title,item_category:p.category||'Featured',item_brand:p.partner_name||'Partner seller'}]}});setCheckoutProduct(p);}} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-black text-white hover:bg-indigo-700">Order Now</button>}</div></div></article>)}</div>}
   {!loading&&!error&&(filtered.length>visibleCount||(hasMore&&query.trim().length<2))&&<div className="mt-6 flex justify-center"><button type="button" disabled={loadingMore} onClick={()=>filtered.length>visibleCount?setVisibleCount(count=>count+24):loadMoreProducts()} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:border-slate-500 disabled:opacity-60">{loadingMore?'Loading products…':filtered.length>visibleCount?`Show more loaded products (${filtered.length-visibleCount})`:'Load more products'}</button></div>}
  </section>
{networkLoading&&<div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900" role="status">Checking approved partner networks (time-limited)…</div>}
   {networkError&&<div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">{networkError}</div>}
   {networkMessage&&<div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">{networkMessage}</div>}
   {networkProducts.length>0&&<section className="mt-6" aria-labelledby="network-results-title"><h3 id="network-results-title" className="text-lg font-black text-slate-900">Partner network matches</h3><p className="mt-1 text-xs leading-5 text-slate-500">These are live network discovery candidates, not yet verified for purchase in {displayCountryName(marketCountry)}.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{networkProducts.map(p=><article key={p.id} className="overflow-hidden rounded-2xl border border-amber-200 bg-white"><div className="aspect-[4/3] bg-slate-100">{p.image_url?<img src={p.image_url} alt={p.title} loading="lazy" decoding="async" className="h-full w-full object-contain"/>:<div className="grid h-full place-items-center text-xs text-slate-400">Image not supplied</div>}</div><div className="p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">Research candidate · purchase disabled</p><h4 className="mt-2 font-bold text-slate-900">{p.title}</h4><p className="mt-1 text-xs text-slate-500">{p.partner_name} · {p.network}</p>{p.network_price!=null&&<p className="mt-2 text-sm font-bold">{new Intl.NumberFormat(undefined,{style:'currency',currency:p.network_currency}).format(p.network_price)} <span className="text-[10px] font-normal text-slate-400">Network feed price; not local checkout price</span></p>}<p className="mt-3 text-xs leading-5 text-amber-800">{p.market_message}</p></div></article>)}</div></section>}
  <section id="why-veltora" className="border-y border-slate-200 bg-white"><div className="mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:grid-cols-3"><div className="flex gap-3"><Globe2 className="mt-1 text-indigo-600" size={22}/><div><h3 className="font-bold">Global sellers</h3><p className="mt-1 text-xs leading-5 text-slate-500">Discover products from independent sellers.</p></div></div><div className="flex gap-3"><ShieldCheck className="mt-1 text-indigo-600" size={22}/><div><h3 className="font-bold">Seller checkout</h3><p className="mt-1 text-xs leading-5 text-slate-500">Payment, delivery, returns and customer support are handled by the seller.</p></div></div><div className="flex gap-3"><ExternalLink className="mt-1 text-indigo-600" size={22}/><div><h3 className="font-bold">Affiliate transparency</h3><p className="mt-1 text-xs leading-5 text-slate-500">Veltora may earn a commission from qualifying purchases, at no extra cost to you.</p></div></div></div></section>
  {checkoutProduct&&<div role="dialog" aria-modal="true" aria-label="Seller checkout" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"><section className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl"><header className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><div><p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Seller checkout</p><h2 className="font-black">{checkoutProduct.title}</h2></div><button onClick={()=>setCheckoutProduct(null)} className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-bold">Close ×</button></header>{embedded(checkoutProduct)?<iframe title={checkoutProduct.title+' seller checkout'} src={checkoutProduct.checkout_url} className="min-h-[65vh] w-full flex-1 bg-white" sandbox="allow-forms allow-scripts allow-same-origin allow-popups" allow="payment *" referrerPolicy="strict-origin-when-cross-origin"/>:<div className="p-8 text-center"><h3 className="text-lg font-black">This seller uses its own checkout</h3><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600">This seller does not currently permit an embedded checkout. Continue through the tracked seller link in a new tab; this Veltora page will stay open.</p><a href={`/go/${checkoutProduct.id}?market=${marketCountry}`} target="_blank" rel="sponsored nofollow noopener" className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700">Continue to seller <ExternalLink size={15}/></a><p className="mt-3 text-xs text-slate-400">The seller handles final price, payment, delivery, returns and customer support.</p></div>}<p className="border-t border-slate-200 px-4 py-3 text-[11px] leading-5 text-slate-500">Payment is processed by the seller. Veltora does not collect or store card or wallet credentials. If the seller blocks embedding, the checkout frame may not load; do not enter payment details unless the seller’s genuine checkout is visible.</p></section></div>}
  <footer className="bg-slate-950 px-5 py-8 text-center text-xs text-slate-400"><p className="font-black tracking-widest text-white">VELTORA GLOBAL</p><div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2"><a href="/about" className="underline">About</a><a href="/contact" className="underline">Contact</a><a href="/partners" className="underline">Partner with us</a><a href="/guides" className="underline">Buying guides</a><a href="/updates" className="underline">Product updates</a><a href="/privacy" className="underline">Privacy</a><a href="/terms" className="underline">Terms</a><a href="/policies" className="underline">Affiliate disclosure</a></div><p className="mt-3"><a className="underline" href="mailto:asifsikder188@gmail.com">asifsikder188@gmail.com</a></p><p className="mt-4 text-[10px]">© {new Date().getFullYear()} Veltora Global</p></footer>
 </main>;
}
