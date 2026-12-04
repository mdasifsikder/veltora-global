'use client';
import { useEffect, useState } from 'react';
import Script from 'next/script';

export default function AdSenseBanner(){
 const [config,setConfig]=useState(null),[ready,setReady]=useState(false);
 useEffect(()=>{let active=true;fetch('/api/ad-config',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(active&&d?.enabled&&d?.client_id&&d?.slot_id)setConfig(d);}).catch(()=>{});return()=>{active=false;};},[]);
 const showAd=()=>{if(!config)return;try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch{}};
 if(!config)return null;
 return <section aria-label="Advertisement" className="mx-auto my-3 max-w-5xl px-3 sm:px-5">
  <div className="mx-auto max-w-[970px] overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-1.5 shadow-sm">
   <p className="mb-0.5 text-center text-[8px] font-medium uppercase tracking-[.18em] text-slate-400">Advertisement</p>
   <Script id="veltora-adsense" async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client_id}`} crossOrigin="anonymous" strategy="afterInteractive" onReady={()=>{setReady(true);showAd();}}/>
   <ins className="adsbygoogle block" style={{display:'block',minHeight:'60px',maxHeight:'90px'}} data-ad-client={config.client_id} data-ad-slot={config.slot_id} data-ad-format="horizontal" data-full-width-responsive="true"/>
   {!ready&&<p className="py-2 text-center text-[9px] text-slate-400">Ad space</p>}
  </div>
 </section>;
}
