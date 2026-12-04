'use client';
import { useEffect, useState } from 'react';
import Script from 'next/script';

export default function AdSenseBanner(){
 const [config,setConfig]=useState(null),[ready,setReady]=useState(false);
 useEffect(()=>{let active=true;fetch('/api/ad-config',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(active&&d?.enabled&&d?.client_id&&d?.slot_id)setConfig(d);}).catch(()=>{});return()=>{active=false;};},[]);
 const showAd=()=>{if(!config)return;try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch{}};
 if(!config)return null;
 return <section aria-label="Advertisement" className="mx-auto my-3 max-w-7xl px-5"><div className="mx-auto max-w-4xl overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-2"><p className="mb-1 text-center text-[9px] uppercase tracking-widest text-slate-400">Advertisement</p><Script id="veltora-adsense" async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client_id}`} crossOrigin="anonymous" strategy="afterInteractive" onReady={()=>{setReady(true);showAd();}}/><ins className="adsbygoogle block" style={{display:'block',minHeight:'90px'}} data-ad-client={config.client_id} data-ad-slot={config.slot_id} data-ad-format="auto" data-full-width-responsive="true"/>{!ready&&<p className="py-5 text-center text-[10px] text-slate-400">Ad space</p>}</div></section>;
}
