'use client';
import { useEffect, useState } from 'react';
import Script from 'next/script';

export default function AdSenseBanner(){
 const [config,setConfig]=useState(null);
 const [scriptReady,setScriptReady]=useState(false);
 const [adsAllowed,setAdsAllowed]=useState(false);
 useEffect(()=>{
  const readChoice=()=>{try{setAdsAllowed(localStorage.getItem('veltora_privacy_choice')==='all');}catch{setAdsAllowed(false);}};
  readChoice();
  window.addEventListener('veltora-consent-updated',readChoice);
  return()=>window.removeEventListener('veltora-consent-updated',readChoice);
 },[]);
 useEffect(()=>{
  let active=true;
  fetch('/api/ad-config',{cache:'no-store'})
   .then(r=>r.ok?r.json():null)
   .then(d=>{if(active&&d?.enabled&&d?.client_id&&d?.slot_id)setConfig(d);})
   .catch(()=>{});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!config||!scriptReady||!adsAllowed)return;
  try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch{}
 },[config,scriptReady,adsAllowed]);
 if(!config||!adsAllowed)return null;
 return <aside aria-label="Sponsored" className="flex w-full max-w-[336px] items-center gap-2">
  <span className="shrink-0 text-[9px] font-medium uppercase tracking-wider text-slate-400">Ad</span>
  <div className="min-w-0 flex-1 overflow-hidden">
   <Script id="veltora-adsense" async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client_id}`} crossOrigin="anonymous" strategy="afterInteractive" onLoad={()=>setScriptReady(true)}/>
   <ins className="adsbygoogle block" style={{display:'inline-block',width:'320px',height:'50px',maxWidth:'100%'}} data-ad-client={config.client_id} data-ad-slot={config.slot_id}/>
  </div>
 </aside>;
}
