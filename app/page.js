'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search, ExternalLink, Sparkles, ShieldCheck, Globe2, Menu, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

const CATEGORIES=['All','Fashion & Shirts','Tech Gadgets','Watches & Luxury','Home & Lifestyle','Software & AI'];
const FALLBACK='https://images.pexels.com/photos/3921817/pexels-photo-3921817.jpeg?auto=compress&cs=tinysrgb&w=900';
export default function Storefront(){
 const [products,setProducts]=useState([]),[loading,setLoading]=useState(true),[query,setQuery]=useState(''),[category,setCategory]=useState('All'),[error,setError]=useState('');
 useEffect(()=>{let live=true;(async()=>{const {data,error}=await supabase.from('products').select('id,title,description,category,image_url,affiliate_url,partner_name,is_published').eq('is_published',true).order('created_at',{ascending:false}).limit(120);if(!live)return;if(error)setError('Product catalog is temporarily unavailable.');else setProducts((data||[]).filter(p=>p.affiliate_url&&/^https:\/\//i.test(p.affiliate_url)));setLoading(false);})();return()=>{live=false;};},[]);
 const filtered=useMemo(()=>products.filter(p=>(category==='All'||p.category===category)&&((p.title||'').toLowerCase().includes(query.toLowerCase())||(p.description||'').toLowerCase().includes(query.toLowerCase()))),[products,category,query]);
 return <main className="min-h-screen bg-slate-50 text-slate-900">
  <header className="bg-slate-950 text-white">
   <div className="mx-auto max-w-7xl px-5 py-5 flex items-center justify-between gap-4">
    <a href="/" className="flex items-center gap-2 font-black tracking-tight text-xl"><span className="rounded-xl bg-amber-400 p-2 text-slate-950"><Sparkles size={20}/></span> VELTORA <span className="text-amber-400">GLOBAL</span></a>
    <nav className="hidden sm:flex items-center gap-6 text-sm text-slate-300"><a href="#catalog" className="hover:text-white">Explore</a><a href="/policies" className="hover:text-white">Affiliate Disclosure</a><a href="/admin" className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950">Admin</a></nav>
    <a href="/admin" className="sm:hidden rounded-lg bg-amber-400 p-2 text-slate-950" aria-label="Admin"><Menu size={19}/></a>
   </div>
   <div className="border-t border-white/10"><div className="mx-auto max-w-7xl px-5 py-16 sm:py-24">
    <p className="mb-4 text-xs font-bold uppercase tracking-[.25em] text-amber-300">Discover • Compare • Shop Direct</p>
    <h1 className="max-w-3xl text-4xl font-black leading-tight sm:text-6xl">Find products worth <span className="text-amber-400">your attention.</span></h1>
    <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">Explore selected products from external sellers and trusted affiliate partners. When you choose a product, you complete your purchase securely on the seller’s own website.</p>
    <a href="#catalog" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950">Explore catalog <ExternalLink size={16}/></a>
   </div></div>
  </header>
  <section className="mx-auto max-w-7xl px-5 py-8 sm:py-12" id="catalog">
   <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Curated marketplace</p><h2 className="mt-1 text-2xl font-black sm:text-3xl">Explore the catalog</h2><p className="mt-2 text-sm text-slate-500">Seller handles checkout, payment, shipping and returns.</p></div>
    <div className="relative w-full sm:max-w-sm"><Search className="absolute left-3 top-3 text-slate-400" size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products..." className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"/></div>
   </div>
   <div className="mt-6 flex gap-2 overflow-x-auto pb-2">{CATEGORIES.map(c=><button key={c} onClick={()=>setCategory(c)} className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold ${category===c?'bg-slate-950 text-white':'border border-slate-200 bg-white text-slate-600'}`}>{c}</button>)}</div>
   {loading?<div className="py-20 text-center text-sm text-slate-500">Loading catalog…</div>:error?<div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">{error}</div>:filtered.length===0?<div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><p className="font-bold">No matching products yet</p><p className="mt-2 text-sm text-slate-500">Try another search or category. New products appear after they are reviewed and published.</p></div>:
    <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(p=><article key={p.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
     <div className="aspect-[4/3] overflow-hidden bg-slate-100"><img src={p.image_url||FALLBACK} alt={p.title} onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src=FALLBACK;}} className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/></div>
     <div className="p-5"><div className="flex items-center justify-between gap-2"><span className="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-bold text-indigo-700">{p.category||'Featured'}</span><span className="text-[10px] font-semibold text-slate-400">{p.partner_name||'Partner seller'}</span></div>
      <h3 className="mt-3 text-lg font-extrabold">{p.title}</h3><p className="mt-2 min-h-10 text-sm leading-6 text-slate-500">{p.description||'View product details and current availability at the seller website.'}</p>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><div><p className="text-xs font-bold text-slate-900">Check seller price</p><p className="mt-1 text-[10px] text-slate-400">Price & availability may change</p></div><a href={`/go/${p.id}`} target="_blank" rel="sponsored noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-black text-white hover:bg-indigo-700">Visit seller <ExternalLink size={14}/></a></div>
     </div></article>)}</div>}
  </section>
  <section className="border-y border-slate-200 bg-white"><div className="mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:grid-cols-3">
   <div className="flex gap-3"><Globe2 className="mt-1 text-indigo-600" size={22}/><div><h3 className="font-bold">Global sellers</h3><p className="mt-1 text-xs leading-5 text-slate-500">Browse products and continue to the merchant’s own website.</p></div></div>
   <div className="flex gap-3"><ShieldCheck className="mt-1 text-indigo-600" size={22}/><div><h3 className="font-bold">Seller checkout</h3><p className="mt-1 text-xs leading-5 text-slate-500">The seller is responsible for payment, delivery, refunds and customer service.</p></div></div>
   <div className="flex gap-3"><ExternalLink className="mt-1 text-indigo-600" size={22}/><div><h3 className="font-bold">Affiliate transparency</h3><p className="mt-1 text-xs leading-5 text-slate-500">Some links may earn Veltora a commission at no extra cost to you.</p></div></div>
  </div></section>
  <footer className="bg-slate-950 px-5 py-8 text-center text-xs text-slate-400"><p className="font-black tracking-widest text-white">VELTORA GLOBAL</p><p className="mt-3">Independent product discovery. Purchases are completed directly with third-party sellers.</p><div className="mt-3 flex justify-center gap-5"><a href="/policies" className="underline">Affiliate disclosure & policies</a><a href="/admin" className="underline">Admin</a></div><p className="mt-4 text-[10px]">© {new Date().getFullYear()} Veltora Global</p></footer>
 </main>;
}
