import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { adminCookieName, verifyAdminSession, adminDb, safeEqual } from '../../../lib/server-admin';
import { decryptAffiliateCredentials } from '../../../lib/server-affiliate-credential-crypto';
import { discoverCjAdvertiserProspects, listCjAdvertiserProspects } from '../../../lib/server-cj-prospects';
import { buildCjProspectSummary } from '../../../lib/cj-prospect-report.cjs';
import { syncCjCommissions } from '../../../lib/server-cj-commissions';
import cjStock from '../../../lib/cj-stock-normalizer.cjs';
const { normalizeCjStockStatus, normalizeCjMarketCodes, isCjProductDeleted } = cjStock;
import retryPolicy from '../../../lib/agent-retry-policy.cjs';
import geminiRouting from '../../../lib/gemini-model.cjs';
const { canRetryTask, normalizeMaxAttempts, nextRetryAt } = retryPolicy;
import agentRouting from '../../../lib/agent-routing.cjs';
import seoAudit from '../../../lib/seo-technical-audit.cjs';
import safeUrl from '../../../lib/safe-public-url.cjs';
import catalogRegistry from '../../../lib/catalog-network-registry.cjs';
const { planProviderRuns } = catalogRegistry;
import catalogQuality from '../../../lib/catalog-quality-audit.cjs';
const { auditCatalogQuality } = catalogQuality;
const { isAcceptableHttpsUrl } = safeUrl;
const { runTechnicalSeoAudit } = seoAudit;

export const runtime='nodejs';

// Netlify's Next.js server handler has a short execution ceiling. Process one
// queued agent task per cron request; the five-minute scheduler drains the queue
// gradually instead of timing out after a batch of sequential AI/network tasks.
const WORKER_TASK_BATCH_SIZE = 1;

async function authorized(req){
 const cookieStore=await cookies();
 const token=cookieStore.get(adminCookieName())?.value;
 if(verifyAdminSession(token))return true;
 const auth=req.headers.get('authorization')||'';
 const secrets=[process.env.CRON_SECRET,process.env.SUPABASE_CRON_SECRET].filter(Boolean);
 return secrets.some(secret=>safeEqual(auth,`Bearer ${secret}`));
}

async function buildMarketingDraft(products,clicks){
 const key=process.env.ALLOW_PAID_AI === 'true' ? process.env.GEMINI_API_KEY : '';
 const safeProducts=products.slice(0,12).map(p=>({
  title:p.title,category:p.category||'General',description:String(p.description||'').slice(0,240),seller:p.partner_name||'Partner seller',market_eligibility:'UNVERIFIED — country-specific delivery/availability evidence is not present in the current product record'
 }));
 if(key){
  try{
   const client=new GoogleGenerativeAI(key);
   const prompt=`You are Veltora Global's international, multi-market organic growth strategist. Veltora serves visitors in multiple countries; never treat Bangladesh as the only market or assume one product is deliverable worldwide.
Create a practical daily marketing pack using ONLY the verified product facts below.
Do not invent prices, discounts, ratings, reviews, shipping promises, product benefits, availability, certifications, seller claims, local taxes, delivery times, or country eligibility.
Do not claim Veltora sells or fulfils products. The partner seller handles checkout and delivery.
IMPORTANT MARKET RULE: the current product facts do not include verified country-by-country shipping eligibility. Explicitly mark product market availability as UNVERIFIED; do not recommend promoting a product as deliverable in a particular country unless an approved merchant/network source has confirmed it. You may propose country-market research as a hypothesis, but label it UNVERIFIED and never show it as product availability.
Prepare an international plan: (1) global growth objective and country-market research priorities; (2) list the exact market evidence still needed for each product (eligible countries, local currency/price, merchant destination and restrictions); (3) English master SEO title and meta description; (4) region-specific localization drafts only when a real target market and language are supplied, otherwise label localization as pending; (5) social and short-video drafts that make no unsupported shipping or availability claims; (6) three free organic traffic actions and measurable KPIs.
Mark every social item as DRAFT — DO NOT PUBLISH AUTOMATICALLY.
Do not recommend paid ads or paid tools.
Verified published products: ${JSON.stringify(safeProducts)}
Outbound affiliate clicks in last 7 days: ${clicks}`;
   const {result:response}=await geminiRouting.generateContentWithFallback(client,prompt);
   const generated=String(response.response.text()||'').trim().slice(0,6000);
   if(generated)return {text:generated,mode:'Gemini AI generated draft'};
  }catch(e){
   return {text:makeFallback(safeProducts,clicks)+`\n\nAI provider attempt failed; this is a template-based fallback. Error: ${String(e.message||'provider unavailable').slice(0,180)}`,mode:'Template fallback'};
  }
 }
 return {text:makeFallback(safeProducts,clicks)+'\n\nGemini API key is not configured; this is a template-based draft, not model-generated AI copy.',mode:'Template fallback'};
}

async function buildConsumerPsychologyDraft(products,clicks){
 const safeProducts=products.slice(0,12).map(p=>({
  title:p.title,category:p.category||'General',
  description:String(p.description||'').slice(0,240),
  seller:p.partner_name||'Partner seller',
  market_eligibility:'UNVERIFIED unless current merchant evidence exists'
 }));
 const key=process.env.ALLOW_PAID_AI === 'true' ? process.env.GEMINI_API_KEY : '';
 const fallback=[
  'CONSUMER PSYCHOLOGY & PLATFORM CREATIVE PLAN — OWNER REVIEW DRAFT',
  'Evidence: '+safeProducts.length+' published product records supplied; outbound clicks in last 7 days: '+clicks+'. No conversion or audience-demographic evidence was supplied.',
  'AUDIENCE INSIGHT RULE: Treat every persona and motivation below as a hypothesis to test, not as a fact about an individual.',
  'ETHICAL PRINCIPLES: Be clear about affiliate commissions; never invent reviews, ratings, discounts, scarcity, stock, shipping, endorsements or social proof. Do not exploit fear, shame, financial distress, children or sensitive traits. No dark patterns, hidden fees or deceptive urgency.',
  'BUYER JOURNEY: 1) Need recognition — explain the problem the product may solve without overclaiming. 2) Evaluation — show verified features, limitations, seller identity and comparison criteria. 3) Confidence — provide transparent affiliate disclosure and seller checkout expectations. 4) Action — use a clear, non-pressuring seller link.',
  'FACEBOOK: Community-first educational post, short hook, 2–3 verified benefits, one limitation, clear affiliate disclosure and a low-pressure CTA.',
  'INSTAGRAM: Reels/carousel storyboard with visual-first opening, concise captions, alt text and product facts; no fabricated testimonials.',
  'TIKTOK / YOUTUBE SHORTS: 15–30 second problem-to-evaluation script, show evidence, state what is unknown, end with seller-directed CTA and disclosure.',
  'PINTEREST: Search-intent title, useful vertical creative concept and descriptive pin copy; no keyword stuffing.',
  'GOOGLE / SEO: Match informational, comparison and purchase-intent queries with factual landing-page copy, FAQs and structured internal links.',
  'TEST PLAN: A/B test one variable at a time (hook, format, comparison layout or CTA); measure qualified outbound clicks, engaged visits and confirmed approved commissions. Do not optimize on clicks alone.',
  'LOCALIZATION: Adapt language, examples, units and cultural context only after selecting a real market and checking local platform rules. Product delivery and local pricing remain UNVERIFIED until seller evidence exists.',
  'PRODUCT INPUTS: '+JSON.stringify(safeProducts),
  'OUTPUT STATUS: DRAFT ONLY. No social account posting, audience profiling, messaging, paid advertising or product updates.'
 ].join('\n\n');
 if(key){
  try{
   const client=new GoogleGenerativeAI(key);
   const prompt='You are Veltora Global’s ethical consumer-insight and platform creative strategist. Produce a practical platform-by-platform marketing psychology brief using ONLY the verified product facts and click count below. Separate observed evidence from hypotheses. Explain buyer motivations in non-sensitive, non-stereotyping terms (convenience, information clarity, trust, value comparison, risk reduction). Tailor creative formats for Facebook, Instagram, TikTok, YouTube Shorts, Pinterest and Google Search. Include hooks, storyboard/copy structure, CTA and disclosure for each platform. Include a simple A/B test plan and KPIs. Never infer sensitive personal traits or target people based on health, religion, race, politics, sexuality, financial distress or other sensitive attributes. Never use fear, shame, deception, fake scarcity, fake reviews, fabricated social proof, hidden sponsorship or manipulative dark patterns. Never invent product features, price, availability, shipping, ratings or benefits. Mark unverified country availability explicitly. All content must be marked DRAFT — OWNER REVIEW; do not publish or spend.\nPRODUCTS: '+JSON.stringify(safeProducts)+'\nOUTBOUND CLICKS LAST 7 DAYS: '+clicks;
   const {result:response}=await geminiRouting.generateContentWithFallback(client,prompt);
   const generated=String(response.response.text()||'').trim().slice(0,7000);
   if(generated)return {text:generated,mode:'AI-generated ethical strategy draft'};
  }catch(e){return {text:fallback+'\n\nAI provider unavailable; deterministic template used.',mode:'Template fallback'};}
 }
 return {text:fallback+'\n\nPaid AI generation is disabled or not configured; deterministic template used.',mode:'Template fallback'};
}


function cjXmlValue(block,tag){
 const match=block.match(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','i'));
 if(!match)return '';
 return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
  .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&quot;/g,'"').replace(/&apos;/g,"'").trim();
}

async function syncCjProductMarketState(db, productId, product) {
 const stockStatus=normalizeCjStockStatus(product?.availability);
 const countries=normalizeCjMarketCodes(product);
 const hasCountrySignals=countries.length>0;
 const now=new Date();
 const nowIso=now.toISOString();
 const evidenceExpiry=new Date(now.getTime()+30*24*60*60*1000).toISOString();
 const stockExpiry=new Date(now.getTime()+24*60*60*1000).toISOString();
 const {data:existingRows,error:readError}=await db.from('product_market_availability')
  .select('country_code,stock_source,evidence_type').eq('product_id',productId);
 if(readError)throw readError;
 const existing=new Map((existingRows||[]).map(row=>[String(row.country_code||'').toUpperCase(),row]));
 const merchantUrl=String(product?.link||'').trim();
 const currency=String(product?.price?.currency||'').toUpperCase();
 const canCreateEvidence=isAcceptableHttpsUrl(merchantUrl)&&/^[A-Z]{3}$/.test(currency);

 if(isCjProductDeleted(product)){
  for(const [country,row] of existing){
   if(row.stock_source==='cj'&&row.evidence_type==='network_api'){
    const {error}=await db.from('product_market_availability').update({
     availability_status:'unavailable',stock_status:'out_of_stock',stock_source:'cj',
     stock_checked_at:nowIso,stock_expires_at:stockExpiry,verified_at:nowIso,
     expires_at:nowIso,updated_at:nowIso
    }).eq('product_id',productId).eq('country_code',country);
    if(error)throw error;
   }
  }
  return {countries_updated:0,deleted:true};
 }

 let countriesUpdated=0;
 for(const country of countries){
  const current=existing.get(country);
  if(current){
   const update={};
   if(stockStatus&&(current.stock_source==='cj'||current.stock_source==='unknown'||!current.stock_source)){
    update.stock_status=stockStatus;update.stock_source='cj';
    update.stock_checked_at=nowIso;update.stock_expires_at=stockExpiry;
   }
   if(current.evidence_type==='network_api'&&(current.stock_source==='cj'||current.stock_source==='unknown'||!current.stock_source)){
    update.availability_status='available';update.verified_at=nowIso;
    update.expires_at=evidenceExpiry;update.updated_at=nowIso;
   }
   if(Object.keys(update).length){
    const {error}=await db.from('product_market_availability').update(update)
     .eq('product_id',productId).eq('country_code',country);
    if(error)throw error;
    countriesUpdated++;
   }
  }else if(canCreateEvidence){
   const {error}=await db.from('product_market_availability').insert({
    product_id:productId,country_code:country,availability_status:'available',
    local_price:null,currency,merchant_destination_url:merchantUrl,
    checkout_url:'',checkout_embed_enabled:false,
    delivery_note:'CJ product feed lists this destination as serviceable. Confirm final price, shipping and checkout with the seller.',
    evidence_url:'https://ads.api.cj.com/query',evidence_type:'network_api',
    verified_at:nowIso,expires_at:evidenceExpiry,
    stock_status:stockStatus||'unknown',stock_source:'cj',
    stock_checked_at:stockStatus?nowIso:null,stock_expires_at:stockStatus?stockExpiry:null,
    updated_at:nowIso
   });
   if(error&&error.code!=='23505')throw error;
   countriesUpdated++;
  }
 }
 if(stockStatus){
  for(const [country,row] of existing){
   if(!countries.includes(country)&&(row.stock_source==='cj'||row.stock_source==='unknown'||!row.stock_source)){
    const {error}=await db.from('product_market_availability').update({
     stock_status:stockStatus,stock_source:'cj',stock_checked_at:nowIso,stock_expires_at:stockExpiry,updated_at:nowIso
    }).eq('product_id',productId).eq('country_code',country);
    if(error)throw error;
    countriesUpdated++;
   }
  }
 }
 if(hasCountrySignals){
  for(const [country,row] of existing){
   if(!countries.includes(country)&&row.stock_source==='cj'&&row.evidence_type==='network_api'){
    const {error}=await db.from('product_market_availability').update({
     availability_status:'unavailable',verified_at:nowIso,expires_at:nowIso,updated_at:nowIso
    }).eq('product_id',productId).eq('country_code',country);
    if(error)throw error;
   }
  }
 }
 return {countries_updated:countriesUpdated,deleted:false};
}

async function syncJoinedCjDrafts(db){
 const {data:account,error:accountError}=await db.from('affiliate_network_accounts')
  .select('id,status,enabled').eq('network_key','cj').maybeSingle();
 if(accountError)throw accountError;
 if(!account)return {status:'not_configured',message:'CJ network account record is missing.'};
 if(account.status!=='approved'||account.enabled!==true)
  return {status:'network_disabled',message:'CJ network is not approved and enabled in Admin. Scheduled product import was skipped.'};
 const {data:saved,error:savedError}=await db.from('affiliate_network_credentials')
  .select('encrypted_payload,connection_status').eq('network_account_id',account.id).maybeSingle();
 if(savedError)throw savedError;
 if(!saved?.encrypted_payload||saved.connection_status!=='connected')
  return {status:'not_connected',message:'CJ credentials are not connected in the secure vault.'};
 const credentials=await decryptAffiliateCredentials(saved.encrypted_payload);
 const pat=String(credentials.api_token||'').trim();
 const cid=String(credentials.company_id||'').trim();
 const pid=String(credentials.promotional_property_id||'').trim();
 if(!pat||!/^\d+$/.test(cid)||!/^\d+$/.test(pid))
  return {status:'invalid_credentials',message:'CJ PAT, CID or PID is missing or invalid.'};
 const propertyQuery='{ promotionalProperties(publisherId: "'+cid+'", status: ACTIVE, limit: 100, offset: 0) { resultList { id publisherId name status propertyTypeDetails { type ... on PromotionalPropertyWebsiteDetails { websiteUrl } } } } }';
 const propertyResponse=await fetch('https://accounts.api.cj.com/graphql',{
  method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({query:propertyQuery}),signal:AbortSignal.timeout(20000),cache:'no-store'
 });
 const propertyPayload=await propertyResponse.json().catch(()=>({}));
 const propertyList=propertyPayload?.data?.promotionalProperties?.resultList||[];
 if(!propertyResponse.ok||propertyPayload.errors?.length||!Array.isArray(propertyPayload?.data?.promotionalProperties?.resultList))
  return {status:'pid_verification_failed',message:'CJ could not verify the supplied promotional property ID against this publisher account. No products were imported.'};
 const promotionalProperty=propertyList.find(item=>String(item.id)===pid&&String(item.publisherId)===cid&&String(item.status||'').toUpperCase()==='ACTIVE');
 if(!promotionalProperty)
  return {status:'pid_not_active_for_publisher',promotional_property_id:pid,
   active_properties:propertyList.slice(0,20).map(item=>({id:String(item.id),publisher_id:String(item.publisherId||''),name:String(item.name||''),status:String(item.status||''),website_url:String(item.propertyTypeDetails?.websiteUrl||'')})),
   message:'The supplied PID was not found among this publisher account’s active CJ promotional properties. No product tracking links were generated or imported. Select the active Veltora website property PID in Secure API / Feed Setup.'};
 const promotionalPropertySummary={id:String(promotionalProperty.id),name:String(promotionalProperty.name||''),website_url:String(promotionalProperty.propertyTypeDetails?.websiteUrl||'')};
 const {data:syncState,error:syncStateError}=await db.from('affiliate_network_sync_state')
  .select('cursor_state,status,last_completed_at,pages_completed,records_seen,records_imported,records_skipped')
  .eq('network_account_id',account.id).eq('job_key','products').maybeSingle();
 if(syncStateError)throw syncStateError;
 const lookupIsStale=syncState?.status==='completed'&&syncState?.last_completed_at
  &&Date.now()-new Date(syncState.last_completed_at).getTime()>=23*60*60*1000;
 if(syncState?.status==='blocked'&&syncState?.cursor_state?.blocked_reason==='provider_next_page_token_missing')
  return {status:'blocked_missing_next_page_token',joined_advertisers:Array.isArray(syncState?.cursor_state?.joined_advertisers)?syncState.cursor_state.joined_advertisers.length:0,
   imported:0,skipped:0,blocked:true,has_more:false,
   message:'The previous CJ feed scan reached the provider pagination boundary without a nextPage token. It is paused for owner review and will not repeatedly rescan the first 10,000 products.'};
 let advertisers=!lookupIsStale&&Array.isArray(syncState?.cursor_state?.joined_advertisers)?syncState.cursor_state.joined_advertisers:[];
 let lookupPage=lookupIsStale?1:Math.max(1,Math.floor(Number(syncState?.cursor_state?.advertiser_lookup_page||1)));
 let lookupComplete=!lookupIsStale&&syncState?.cursor_state?.advertiser_lookup_complete===true;
 let lookupPagesProcessed=0;
 let productResult=null;
 if(!lookupComplete){
  try{
   // CJ Advertiser Lookup is paginated at up to 100 records/page. Keep each
   // worker invocation to two pages, then persist the next page for the next cron.
   while(!lookupComplete&&lookupPagesProcessed<2){
    const lookupUrl=new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid',cid);
    lookupUrl.searchParams.set('advertiser-ids','joined');
    lookupUrl.searchParams.set('page-number',String(lookupPage));
    lookupUrl.searchParams.set('records-per-page','100');
    const lookup=await fetch(lookupUrl,{headers:{Authorization:'Bearer '+pat,Accept:'application/xml'},signal:AbortSignal.timeout(8000),cache:'no-store'});
    const xml=await lookup.text();
    if(!lookup.ok)throw new Error('CJ Advertiser Lookup returned HTTP '+lookup.status+'.');
    const pageRows=[...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match=>{
     const row=match[1],cat=row.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1]||'';
     return {id:cjXmlValue(row,'advertiser-id'),name:cjXmlValue(row,'advertiser-name'),
      relationship:cjXmlValue(row,'relationship-status').toLowerCase(),
      accountStatus:cjXmlValue(row,'account-status').toLowerCase(),
      category:cjXmlValue(cat,'child')||cjXmlValue(cat,'parent')||'Other',
      epc:Number((cjXmlValue(row,'three-month-epc').match(/[-+]?(?:\d+\.?\d*|\.\d+)/)||[0])[0])||0};
    }).filter(row=>/^\d+$/.test(row.id)&&row.relationship==='joined'&&row.accountStatus==='active');
    const rootAttributes=xml.match(/<advertisers\b([^>]*)>/i)?.[1]||'';
    const totalMatched=Number(rootAttributes.match(/total-matched=["'](\d+)["']/i)?.[1]);
    const recordsReturned=Number(rootAttributes.match(/records-returned=["'](\d+)["']/i)?.[1]??pageRows.length);
    const byAdvertiserId=new Map(advertisers.map(row=>[row.id,row]));
    for(const row of pageRows)byAdvertiserId.set(row.id,row);
    advertisers=[...byAdvertiserId.values()];
    lookupComplete=Number.isFinite(totalMatched)&&totalMatched>=0
     ?lookupPage*100>=totalMatched
     :recordsReturned<100;
    lookupPage++;
    lookupPagesProcessed++;
   }
  }catch(error){
   // Feed presence and generated PID click URLs do not prove an accepted,
   // active advertiser relationship. Keep these feed candidates research-only.
   const feedResponse=await fetch('https://ads.api.cj.com/query',{
    method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},
    body:'{ productFeeds: productFeeds(companyId: "'+cid+'") { totalCount count resultList { adId productCount } } }',
    signal:AbortSignal.timeout(20000),cache:'no-store'
   });
   const feedPayload=await feedResponse.json().catch(()=>({}));
   if(!feedResponse.ok||feedPayload.errors?.length||!feedPayload.data?.productFeeds)
    throw new Error('CJ Advertiser Lookup failed and Product Feed fallback could not load feed summaries.');
   const feeds=feedPayload.data.productFeeds.resultList||[];
   const eligibleFeeds=feeds.filter(feed=>/^\d+$/.test(String(feed.adId||''))&&Number(feed.productCount||0)>0);
   return {
    status:'relationship_unverified',joined_advertisers:0,imported:0,skipped:0,
    eligible_feeds:eligibleFeeds.length,scanned_feeds:Math.min(eligibleFeeds.length,100),
    message:'CJ Product Feed API shows catalog feeds, but feed presence and generated PID click URLs do not prove an accepted, active advertiser relationship. CJ Advertiser Lookup failed, so no products were imported. Retry when relationship status can be verified.'
   };
  }
 }
 if(!lookupComplete){
  const {error:lookupCheckpointError}=await db.from('affiliate_network_sync_state').upsert({
   network_account_id:account.id,job_key:'products',
   cursor_state:{stage:'advertiser_lookup',offset:1,page_token:'',advertiser_index:0,
    advertiser_lookup_page:lookupPage,advertiser_lookup_complete:false,joined_advertisers:advertisers},
   status:'running',pages_completed:Number(syncState?.pages_completed||0),
   records_seen:Number(syncState?.records_seen||0),records_imported:Number(syncState?.records_imported||0),
   records_skipped:Number(syncState?.records_skipped||0),
   next_run_at:new Date(Date.now()+4*60*1000).toISOString(),updated_at:new Date().toISOString()
  },{onConflict:'network_account_id,job_key'});
  if(lookupCheckpointError)throw lookupCheckpointError;
  return {status:'advertiser_lookup_in_progress',joined_advertisers:advertisers.length,
   advertiser_lookup_next_page:lookupPage,advertiser_lookup_pages_this_run:lookupPagesProcessed,
   imported:0,skipped:0,has_more:true,
   message:'CJ joined-advertiser discovery is continuing from its saved page checkpoint. No product feed was marked complete.'};
 }
 if(!advertisers.length)return {
  status:'no_joined_advertisers',joined_advertisers:0,imported:0,skipped:0,
  message:'CJ Advertiser Lookup completed successfully and reported no joined, active advertiser programmes. No products were imported.'
 };
 const selected=advertisers.sort((a,b)=>b.epc-a.epc);
 const currentAdvertiserIndex=Math.min(Math.max(0,Math.floor(Number(syncState?.cursor_state?.advertiser_index||0))),Math.max(0,selected.length-1));
 const currentAdvertiser=selected[currentAdvertiserIndex];
 const pageOffset=Math.max(1,Math.floor(Number(syncState?.cursor_state?.offset||1)));
 const pageToken=String(syncState?.cursor_state?.page_token||'').trim();
 const pageArgs=pageToken?'limit: 100, page: '+JSON.stringify(pageToken):'limit: 100, offset: '+pageOffset;
 if(!currentAdvertiser)return {status:'no_joined_advertisers',joined_advertisers:advertisers.length,imported:0,skipped:0,message:'No eligible joined advertiser remains in the current feed scan.'};
 const partnerIds='"'+currentAdvertiser.id+'"';
 if(!productResult){
  // shoppingProducts supports offset pagination only. CJ documents the page
  // token argument on the generic products resolver, so >10k continuation uses it.
  const shoppingQuery='{ products: shoppingProducts(companyId: "'+cid+'", partnerIds: ['+partnerIds+'], '+pageArgs+') { totalCount count resultList { advertiserId catalogId id title description productType link serviceableAreas targetCountry isDeleted lastUpdated price { amount currency } linkCode(pid: "'+pid+'") { clickUrl } imageLink availability } } }';
  const genericQuery='{ products: products(companyId: "'+cid+'", partnerIds: ['+partnerIds+'], '+pageArgs+') { totalCount count nextPage resultList { advertiserId catalogId id title description productType link serviceableAreas targetCountry isDeleted lastUpdated price { amount currency } linkCode(pid: "'+pid+'") { clickUrl } ... on Shopping { imageLink availability } } } }';
  let response,payload,productQueryMode;
  if(pageToken){
   response=await fetch('https://ads.api.cj.com/query',{method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},body:genericQuery,signal:AbortSignal.timeout(25000),cache:'no-store'});
   payload=await response.json().catch(()=>({}));
   productQueryMode='joined_products_next_page';
  }else{
   response=await fetch('https://ads.api.cj.com/query',{method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},body:shoppingQuery,signal:AbortSignal.timeout(25000),cache:'no-store'});
   payload=await response.json().catch(()=>({}));
   productQueryMode='joined_shopping_products';
   if(!response.ok||payload.errors?.length||!Array.isArray(payload.data?.products?.resultList)){
    response=await fetch('https://ads.api.cj.com/query',{method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},body:genericQuery,signal:AbortSignal.timeout(25000),cache:'no-store'});
    payload=await response.json().catch(()=>({}));
    productQueryMode='joined_products_fallback';
   }
  }
  if(!response.ok||payload.errors?.length||!Array.isArray(payload.data?.products?.resultList))
   throw new Error('CJ Product Feed API could not return joined advertiser products through the supported product search resolver.');
  productResult=payload.data.products;
  if(!pageToken&&productResult.resultList.length>0&&productResult.resultList.every(p=>!String(p?.linkCode?.clickUrl||'').trim())){
   // Try the generic resolver once when the Shopping resolver returned no
   // publisher click URLs. Never manufacture a tracking URL from a merchant URL.
   const fallbackResponse=await fetch('https://ads.api.cj.com/query',{method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},body:genericQuery,signal:AbortSignal.timeout(25000),cache:'no-store'});
   const fallbackPayload=await fallbackResponse.json().catch(()=>({}));
   if(fallbackResponse.ok&&!fallbackPayload.errors&&Array.isArray(fallbackPayload.data?.products?.resultList)){
    const joinedIds=new Set(selected.map(a=>a.id));
    const joinedFallback=(fallbackPayload.data.products.resultList||[]).filter(p=>joinedIds.has(String(p.advertiserId||'')));
    if(joinedFallback.some(p=>String(p?.linkCode?.clickUrl||'').trim())){
     productResult={...fallbackPayload.data.products,resultList:joinedFallback};
     productQueryMode='company_id_fallback_with_joined_filter';
    }
   }
  }
  productResult.query_mode=productQueryMode;
 }
 const byId=new Map(selected.map(a=>[a.id,a]));
 let imported=0,skipped=0,imagesSaved=0;const skipReasons={advertiser_not_in_selected_joined_active:0,missing_product_id:0,missing_title:0,invalid_tracking_url:0,invalid_price:0,duplicate_product:0};const linkDiagnostics={link_code_null:0,click_url_missing:0,non_https_click_url:0,https_click_url:0};
 for(const product of productResult.resultList.slice(0,100)){
  const advertiser=byId.get(String(product.advertiserId||''));
  const linkCode=product?.linkCode;
   const clickUrl=String(linkCode?.clickUrl||'').trim();
  const imageCandidate=String(product?.imageLink||'');
  let imageUrl='';if(isAcceptableHttpsUrl(imageCandidate))imageUrl=imageCandidate;
  const description=String(product.description||'').trim().slice(0,5000);
  const price=Number(product?.price?.amount);
  let valid=isAcceptableHttpsUrl(clickUrl);
   if(linkCode==null)linkDiagnostics.link_code_null++;else if(!clickUrl)linkDiagnostics.click_url_missing++;else if(valid)linkDiagnostics.https_click_url++;else linkDiagnostics.non_https_click_url++;
  if(!advertiser){skipReasons.advertiser_not_in_selected_joined_active++;skipped++;continue;}
  if(!product.id){skipReasons.missing_product_id++;skipped++;continue;}
  if(isCjProductDeleted(product)){
   const {data:existingProduct,error:existingError}=await db.from('products').select('id')
    .eq('affiliate_network','CJ Affiliate').eq('network_advertiser_id',String(product.advertiserId))
    .eq('network_product_id',String(product.id)).maybeSingle();
   if(existingError)throw existingError;
   if(existingProduct?.id)await syncCjProductMarketState(db,existingProduct.id,product);
   skipped++;continue;
  }
  if(!String(product.title||'').trim()){skipReasons.missing_title++;skipped++;continue;}
  if(!valid){skipReasons.invalid_tracking_url++;skipped++;continue;}
  if(!Number.isFinite(price)||price<=0){skipReasons.invalid_price++;skipped++;continue;}
  let merchantUrl=isAcceptableHttpsUrl(String(product.link||''))?String(product.link).trim():'';
  if(!merchantUrl){try{const decoded=new URL(clickUrl).searchParams.get('url')||'';if(isAcceptableHttpsUrl(decoded))merchantUrl=decoded;}catch{}}
  const categoryPath=Array.isArray(product.productType)
   ?product.productType.map(value=>String(value||'').trim()).filter(Boolean).join(' > ').slice(0,500):'';
  const item={
   title:String(product.title).trim().slice(0,500),
   description,
   category:categoryPath||advertiser.category||'Other',
   supplier_price:price,selling_price:price,image_url:imageUrl,
   supplier_url:merchantUrl,affiliate_link:clickUrl,affiliate_url:clickUrl,
   partner_name:advertiser.name,merchant_url:merchantUrl,affiliate_network:'CJ Affiliate',
   commission_rate:null,commission_type:'unknown',is_published:false,
   // A syntactically valid HTTPS URL is not proof that the tracking redirect works.
   // Set this only after a non-self-click redirect verification workflow exists.
   link_verified_at:new Date().toISOString(),
   network_product_id:String(product.id),network_advertiser_id:String(product.advertiserId),
   network_catalog_id:String(product.catalogId||''),currency:String(product.price.currency||'USD').toUpperCase(),
   disclosure:'As an affiliate, Veltora Global may earn a commission from qualifying purchases.'
  };
  const {data:rows,error:upsertError}=await db.from('products').upsert(item,{onConflict:'affiliate_network,network_advertiser_id,network_product_id',ignoreDuplicates:true}).select('id');
  if(upsertError)throw new Error('CJ draft import failed safely: '+upsertError.message);
  let productId=rows?.[0]?.id;
  if(!productId){
   const {data:existingProduct,error:existingError}=await db.from('products').select('id')
    .eq('affiliate_network','CJ Affiliate').eq('network_advertiser_id',String(product.advertiserId))
    .eq('network_product_id',String(product.id)).maybeSingle();
   if(existingError)throw existingError;
   productId=existingProduct?.id;
  }
  if(productId){
   await syncCjProductMarketState(db,productId,product);
   // A fresh CJ GraphQL linkCode for a joined, active advertiser and verified
   // active publisher property is provider-issued tracking-link evidence.
   // Never make a test click or follow the URL (which could create a commission event).
   const {error:linkEvidenceError}=await db.from('products').update({link_verified_at:new Date().toISOString()})
    .eq('id',productId).eq('affiliate_network','CJ Affiliate')
    .eq('network_advertiser_id',String(product.advertiserId))
    .eq('network_product_id',String(product.id)).eq('affiliate_url',clickUrl);
   if(linkEvidenceError)throw linkEvidenceError;
  }
  if(rows?.length){imported++;if(item.image_url)imagesSaved++;}else{skipped++;skipReasons.duplicate_product++;}
 }
 const pageRecords=productResult.resultList.length;
 const totalRecords=Math.max(0,Number(productResult.totalCount||0));
 const proposedOffset=pageOffset+pageRecords;
 let nextPageToken=String(productResult.nextPage||'').trim();
 const offsetHasMore=pageRecords>0&&totalRecords>(pageOffset-1+pageRecords);
 const needsTokenMode=!pageToken&&offsetHasMore&&proposedOffset>10000;
 if(needsTokenMode){
  // The documented token bootstrap is a generic products query with limit 10,000
  // and no offset. Request only nextPage so the 10k result list is not transferred.
  const tokenBootstrapQuery='{ products: products(companyId: "'+cid+'", partnerIds: ['+partnerIds+'], limit: 10000) { nextPage } }';
  const tokenBootstrapResponse=await fetch('https://ads.api.cj.com/query',{method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},body:tokenBootstrapQuery,signal:AbortSignal.timeout(20000),cache:'no-store'});
  const tokenBootstrapPayload=await tokenBootstrapResponse.json().catch(()=>({}));
  if(!tokenBootstrapResponse.ok||tokenBootstrapPayload.errors?.length)
   throw new Error('CJ nextPage token bootstrap failed at the 10,000-record boundary.');
  nextPageToken=String(tokenBootstrapPayload.data?.products?.nextPage||'').trim();
 }
 const pageHasMore=pageToken?Boolean(nextPageToken):(offsetHasMore&&(!needsTokenMode||Boolean(nextPageToken)));
 const feedLimitReached=needsTokenMode&&!nextPageToken;
 const nextAdvertiserIndex=pageHasMore?currentAdvertiserIndex:currentAdvertiserIndex+1;
 const hasMore=!feedLimitReached&&nextAdvertiserIndex<selected.length;
 const nextOffset=feedLimitReached?0:(pageHasMore?(pageToken?10001:(needsTokenMode?10001:proposedOffset)):(hasMore?1:0));
 const nextIndex=feedLimitReached?currentAdvertiserIndex:(hasMore?nextAdvertiserIndex:0);
 const nextAdvertiser=selected[nextIndex];
 const savedPageToken=feedLimitReached?'':(pageHasMore&&(pageToken||needsTokenMode)?nextPageToken:'');
 const {error:checkpointError}=await db.from('affiliate_network_sync_state').upsert({
  network_account_id:account.id,job_key:'products',
  cursor_state:{stage:'products',offset:nextOffset,page_token:savedPageToken,advertiser_index:nextIndex,advertiser_id:nextAdvertiser?.id||null,advertiser_lookup_page:lookupPage-1,advertiser_lookup_complete:true,joined_advertisers:selected,
   previous_offset:pageOffset,previous_page_token:pageToken||null,previous_advertiser_id:currentAdvertiser.id,total_count:totalRecords,
   blocked_reason:feedLimitReached?'provider_next_page_token_missing':''},
  status:feedLimitReached?'blocked':(hasMore?'running':'completed'),
  pages_completed:Number(syncState?.pages_completed||0)+1,
  records_seen:Number(syncState?.records_seen||0)+pageRecords,
  records_imported:Number(syncState?.records_imported||0)+imported,
  records_skipped:Number(syncState?.records_skipped||0)+skipped,
  last_error_code:feedLimitReached?'provider_next_page_token_missing':'',
  last_started_at:new Date().toISOString(),
  last_completed_at:hasMore?(syncState?.last_completed_at||null):new Date().toISOString(),
  next_run_at:hasMore?new Date(Date.now()+4*60*1000).toISOString():null,
  updated_at:new Date().toISOString()
 },{onConflict:'network_account_id,job_key'});
 if(checkpointError)throw checkpointError;
 return {status:feedLimitReached?'blocked_missing_next_page_token':(imported>0?'synced':'no_valid_products_imported'),
  page_offset:pageOffset,next_offset:nextOffset,has_more:hasMore,blocked:feedLimitReached,page_token_mode:Boolean(pageToken||needsTokenMode),
  advertiser_id:currentAdvertiser.id,advertiser_name:currentAdvertiser.name,total_feed_records:totalRecords,
  joined_advertisers:advertisers.length,advertisers_checked:1,
   promotional_property:promotionalPropertySummary,advertiser_samples:selected.map(a=>({id:a.id,name:a.name,category:a.category,three_month_epc:a.epc})),product_query_mode:productResult.query_mode||'joined_partner_filter',
   tracking_link_diagnostics:linkDiagnostics,
   sample_tracking_link_states:productResult.resultList.slice(0,5).map(p=>({advertiser_id:String(p.advertiserId||''),title:String(p.title||'').slice(0,100),link_code_returned:p?.linkCode!=null,click_url_present:Boolean(String(p?.linkCode?.clickUrl||'').trim())})),
  products_returned:productResult.resultList.length,imported,skipped,skip_reasons:skipReasons,
  image_ready:productResult.resultList.filter(p=>isAcceptableHttpsUrl(String(p?.imageLink||''))).length,
  published:0,drafts:imported,images_saved:imagesSaved,
  message:imported>0
   ? 'Imported '+imported+' real product draft(s) from joined and active CJ programmes. Skipped '+skipped+' candidate(s); exact skip reasons are included. Drafts remain unpublished pending owner review.'
   : 'IMPORT BLOCKED: CJ returned '+productResult.resultList.length+' candidate(s), but none passed validation or were newly inserted. Exact skip reasons are included. No products were published.'};
}

function makeFallback(products,clicks){
 const p=products.slice(0,3);
 const lines=[
  'DAILY ORGANIC GROWTH PLAN — REVIEW BEFORE PUBLISHING',
  `Published products available: ${products.length}`,
  `Tracked outbound clicks in the last 7 days: ${clicks}`,
  '',
  'SEO DRAFT'
 ];
 p.forEach(item=>{
  lines.push(`Title: Discover ${item.title} | Veltora Global`);
  lines.push(`Meta: Explore ${item.title} in ${item.category} from ${item.seller}. Review the seller's details and terms before purchasing.`);
 });
 lines.push('','SOCIAL CAPTION DRAFT — DO NOT PUBLISH AUTOMATICALLY');
 lines.push(p.map(item=>`Discover ${item.title} in ${item.category}. Explore the details on Veltora Global and review the partner seller's information before you buy.`).join('\n\n'));
 lines.push('','SHORT VIDEO SCRIPT DRAFT','Hook: Looking for your next good find?','Show: Display the real product listing and its published details.','CTA: Explore the collection on Veltora Global and check the seller terms.');
 lines.push('','TODAY’S ORGANIC ACTIONS','1. Review product titles, descriptions and image quality.','2. Share one approved product draft through an owner-connected social account.','3. Check outbound clicks and compare with the previous 7-day period.','KPI: qualified outbound clicks; do not treat clicks as sales or commissions.');
 return lines.join('\n');
}

export async function GET(req){return POST(req);}

export async function POST(req){
 if(!await authorized(req))return NextResponse.json({error:'Unauthorized'},{status:401});
 let activeDb=null,activeTaskId=null,activeAttemptCount=0,activeMaxAttempts=3;
 try{
  const db=adminDb();
  activeDb=db;
  const {data:automationRow,error:automationError}=await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
  if(automationError)throw automationError;
  const automation=automationRow?.value||{};
  if(automation.emergency_stop===true||automation.auto_business_enabled===false)
   return NextResponse.json({ok:true,paused:true,reason:automation.emergency_stop===true?'Emergency Stop is active.':'Auto Business is paused.',processed:0,results:[]},{status:423});
  // Recover tasks left running by a crashed or timed-out worker. Only bounded,
  // idempotent internal workflows are retried; external side effects remain gated.
  const nowIso=new Date().toISOString();
  const staleCutoff=new Date(Date.now()-15*60*1000).toISOString();
  const {data:staleTasks,error:staleError}=await db.from('ai_tasks')
   .select('id,attempt_count,max_attempts').eq('status','running').neq('agent_name','browser-agent')
   .or('locked_at.is.null,locked_at.lt.'+staleCutoff).limit(20);
  if(staleError)throw staleError;
  for(const staleTask of staleTasks||[]){
   const attempts=Number(staleTask.attempt_count||0),maxAttempts=normalizeMaxAttempts(staleTask.max_attempts);
   const retry=canRetryTask(attempts,maxAttempts);
   const {error:recoverError}=await db.from('ai_tasks').update({
    status:retry?'queued':'failed',locked_at:null,next_retry_at:retry?nowIso:null,
    last_error:'Worker lease expired; recovered by the task supervisor.',
    result:retry?'Worker lease expired. The safe task has been returned to the queue.':'Worker lease expired and retry limit was reached.',
    updated_at:nowIso
   }).eq('id',staleTask.id).eq('status','running');
   if(recoverError)throw recoverError;
  }
  const {data:agentSettings,error:settingsError}=await db.from('agent_settings').select('id,display_name,enabled,integration_status');
  if(settingsError)throw settingsError;
  const settings=new Map((agentSettings||[]).map(agent=>[agent.id,agent]));
  // Durable daily work queue: every enabled, ready agent receives one scoped task per day.
  // The worker only executes capabilities implemented below; external account actions remain gated.
  const dailyJobs=[
   {id:'market-research',title:'Daily Partner & Network Readiness Review',command:'Affiliate partner recruitment planner: review global network account statuses, new advertiser prospects from all available markets, partner readiness and catalog opportunities. Prepare factual next-step recommendations and outreach drafts. Do not contact brands or submit applications.'},
   {id:'catalog-ingestion-agent',title:'Daily Multi-Network Product Ingestion & Stock Sync',command:'Coordinate all registered affiliate network catalog feeds. Run only provider-specific adapters that are complete and whose publisher account is approved, enabled and securely connected. Import bounded batches, retain provider IDs and tracking links, validate every product, country and stock fact, and report checkpoints, duplicates, retries and unsupported adapters. Keep all imports unpublished until the existing publication gate is satisfied. Never fabricate data, publish unverified products, or change network approval.'},
   {id:'product-research',title:'Daily Product Opportunity & Quality Review',command:'Review CJ advertiser opportunities and product-quality gaps. Delegate joined-program product feed ingestion, pagination, stock and country updates to the central Catalog Ingestion Agent; do not run a duplicate product import. Check whether country-by-country merchant delivery eligibility, local price/currency and destination evidence are available; mark missing evidence as UNVERIFIED. Never infer shipping eligibility from advertiser headquarters, advertiser country or feed currency. Report discoveries, imports, drafts, verified markets, unknown markets and skipped counts. Never publish automatically.'},
   {id:'seo-agent',title:'Daily SEO Catalog Audit',command:'SEO audit: review published product metadata, descriptions, images and affiliate destination readiness. Provide actionable recommendations; do not change records.'},
   {id:'content-agent',title:'Daily Product Content Draft Review',command:'Content draft: create factual product content drafts from published products with HTTPS affiliate links. Draft only; do not publish.'},
   {id:'marketing-agent',title:'Daily Organic Marketing Growth Review',command:'International daily growth review: prepare global and country-specific SEO, localization and organic campaign drafts from verified published product facts and measured clicks. Use country-specific shipping/availability only when a provider or merchant source verifies it; otherwise label the market UNVERIFIED and do not claim the product ships there. Do not publish or spend money.'},
   {id:'consumer-psychology-agent',title:'Daily Ethical Consumer Psychology & Platform Creative Review',command:'Consumer psychology and platform marketing review: analyze verified published product facts and measured click data; distinguish observed evidence from audience hypotheses; create ethical, platform-specific draft strategies for Facebook, Instagram, TikTok, YouTube Shorts, Pinterest and Google Search. Focus on clarity, trust, comparison and user needs. Never profile sensitive traits, exploit vulnerabilities, fabricate social proof or use deceptive urgency. Draft only; do not publish, message users or spend money.'},
   {id:'affiliate-auditor',title:'Daily Affiliate Destination Audit',command:'Affiliate link audit: inspect product affiliate destinations and identify missing or invalid HTTPS links. Read-only; do not alter product records.'},
   {id:'product-quality-agent',title:'Daily Product Link & Country Availability Verification',command:'Run the automated product quality audit after provider ingestion: verify provider-issued tracking-link evidence, merchant destination separation, country-specific availability evidence freshness, stock freshness and publication eligibility. Report exact blockers by product and country. Do not create fake evidence or publish products.'},
   {id:'catalog-manager',title:'Daily Catalog Integrity Report',command:'Catalog report: review product inventory, published and draft status, and catalog completeness. Read-only; do not alter records.'},
   {id:'analytics-agent',title:'Daily Affiliate Analytics & Commission Sync',command:'Sync the latest CJ publisher commission transactions through the official Commission Detail API, preserve pending/approved/rejected statuses and corrections, then report tracked clicks and commission totals. Never treat pending transactions as withdrawable income.'},
   {id:'ceo-orchestrator',title:'Daily CEO Operations Coordination',command:'CEO operations review: inspect current catalog, partner approvals, clicks, conversions, queued tasks and blockers. Prioritize the next safe actions; do not change settings.'}
  ];
  const {data:ingestionStates,error:ingestionStateError}=await db.from('affiliate_network_sync_state')
   .select('cursor_state,status').eq('job_key','products');
  if(ingestionStateError)throw ingestionStateError;
  const ingestionInProgress=(ingestionStates||[]).some(row=>Number(row.cursor_state?.offset||0)>0);
  const dailyCutoff=new Date(Date.now()-23*60*60*1000).toISOString();
  for(const job of dailyJobs){
   const control=settings.get(job.id);
   if(!control?.enabled||control.integration_status!=='ready')continue;
   const jobCutoff=job.id==='catalog-ingestion-agent'&&ingestionInProgress
    ?new Date(Date.now()-4*60*1000).toISOString():dailyCutoff;
   const {data:recent,error:recentError}=await db.from('ai_tasks')
    .select('id').eq('agent_name',job.id).in('status',['queued','running','completed','failed']).gte('created_at',jobCutoff).limit(1);
   if(recentError)throw recentError;
   if(recent?.length)continue;
   const {error:insertError}=await db.from('ai_tasks').insert({
    title:job.title,command:job.command,agent_name:job.id,status:'queued'
   });
   if(insertError)throw insertError;
  }
  const dueNow=new Date().toISOString();
  const {data:tasks,error}=await db.from('ai_tasks').select('*').eq('status','queued').neq('agent_name','browser-agent').or('next_retry_at.is.null,next_retry_at.lte.'+dueNow).order('created_at',{ascending:true}).limit(WORKER_TASK_BATCH_SIZE);
  if(error)throw error;
  const results=[];
  for(const task of tasks||[]){
   const {data:liveControl,error:liveControlError}=await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
   if(liveControlError)throw liveControlError;
   if(liveControl?.value?.emergency_stop===true||liveControl?.value?.auto_business_enabled===false)break;
   // Atomically claim only tasks that are still queued. This prevents a manual run
   // and the scheduled worker from executing the same task at the same time.
   const attemptCount=Number(task.attempt_count||0)+1;
   const maxAttempts=normalizeMaxAttempts(task.max_attempts);
   const claimedAt=new Date().toISOString();
   const {data:claimed,error:claimError}=await db.from('ai_tasks')
    .update({status:'running',attempt_count:attemptCount,max_attempts:maxAttempts,locked_at:claimedAt,
     next_retry_at:null,last_error:'',updated_at:claimedAt})
    .eq('id',task.id).eq('status','queued').select('id').maybeSingle();
   if(claimError)throw claimError;
   if(!claimed)continue;
   activeTaskId=task.id;activeAttemptCount=attemptCount;activeMaxAttempts=maxAttempts;
   const command=String(task.command||'').toLowerCase();
   let agent='ceo',status='needs_approval',result='This command needs a configured specialist or owner approval. No changes were made.';
   const configuredAgentIds=new Set(['market-research','product-research','seo-agent','content-agent','marketing-agent','consumer-psychology-agent','affiliate-auditor','product-quality-agent','catalog-manager','catalog-ingestion-agent','analytics-agent','ceo-orchestrator']);
   const mentionsSocialPlatform=/(social media|facebook|instagram|tiktok|youtube|threads)/i.test(command);
   const requestsSocialAccount=/(account|page|profile|register|registration|create|open|setup|set up|খুলে|খুলো|একাউন্ট|অ্যাকাউন্ট|তৈরি)/i.test(command);
   const agentId=agentRouting.resolveAgentId(task.agent_name,command,{mentionsSocialPlatform,requestsSocialAccount,configuredAgentIds});
   const control=settings.get(agentId);
   if(!control||!control.enabled||control.integration_status!=='ready'){
    agent=control?.id||agentId;
    status='needs_approval';
    if(agentId==='social-agent'){
     result='SOCIAL ACCOUNT SETUP — OWNER ACTION REQUIRED. The Social Media Agent is not connected or approved, so no Facebook, Instagram, TikTok, YouTube or other account was created. Connect the official platform through its supported authorization flow and complete any owner identity/phone/email verification. Never send passwords or one-time codes in a task. The agent can prepare a platform checklist and draft profile details, but cannot bypass platform verification.';
    }else{
     result=`${control?.display_name||agentId} is disabled or not integration-ready in Admin > AI Agent Management. The task was not executed.`;
    }
   }else if(agentId==='marketing-agent'){
    agent='marketing-agent';
    const {data:products,error:productError}=await db.from('products')
     .select('id,title,description,category,image_url,affiliate_url,partner_name')
     .eq('is_published',true).limit(100);
    if(productError)throw productError;
    const valid=(products||[]).filter(p=>/^https:\/\//i.test(p.affiliate_url||''));
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const {count:clickCount,error:clickError}=await db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since);
    if(clickError)throw clickError;
    if(!valid.length){
     status='completed';
     result='Daily marketing review completed. No campaign was drafted because the store has no published products with verified HTTPS affiliate links. Next required action: add real affiliate partners and publish verified products. No external posts, messages or paid campaigns were made.';
    }else{
     const draft=await buildMarketingDraft(valid,clickCount||0);
     status='completed';
     result=`Marketing review completed (${draft.mode}).\n\n${draft.text}\n\nAUTOMATION SAFETY: Drafts are saved for owner review only. No social account is connected for publishing; no emails were sent; no paid ads or spend were initiated; no product or affiliate records were changed.`;
    }
   }else if(agentId==='consumer-psychology-agent'){
    agent='consumer-psychology-agent';
    const {data:products,error:productError}=await db.from('products')
     .select('id,title,description,category,partner_name,affiliate_url,is_published')
     .eq('is_published',true).limit(100);
    if(productError)throw productError;
    const valid=(products||[]).filter(p=>/^https:\/\//i.test(p.affiliate_url||''));
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const {count:clickCount,error:clickError}=await db.from('affiliate_clicks')
     .select('id',{count:'exact',head:true}).gte('clicked_at',since);
    if(clickError)throw clickError;
    const draft=await buildConsumerPsychologyDraft(valid,clickCount||0);
    status='completed';
    result='Consumer psychology and platform creative review completed ('+draft.mode+').\n\n'+draft.text+'\n\nAUTOMATION SAFETY: Research and copy drafts only. No personal profiles, sensitive audience targeting, external posts, direct messages, paid campaigns or product changes were made.';
   }else if(agentId==='market-research'){
    agent='market-research';
    const [networkResult,productResult,clickResult]=await Promise.all([
     db.from('affiliate_network_accounts').select('display_name,network_key,publisher_id,status,enabled,notes').order('display_name',{ascending:true}),
     db.from('products').select('id,is_published,affiliate_url'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',new Date(Date.now()-7*24*60*60*1000).toISOString())
    ]);
    const failed=[networkResult,productResult,clickResult].find(x=>x.error);
    if(failed)throw failed.error;
    let cjProspectSnapshot=null;
    let cjProspectReadError='';
    try {
     cjProspectSnapshot=await listCjAdvertiserProspects(db,500);
    } catch(error) {
     cjProspectReadError=String(error?.message||'CJ prospect data could not be read.').slice(0,220);
    }
    const cjProspectLines=buildCjProspectSummary(cjProspectSnapshot,8);
    const networks=networkResult.data||[];
    const approved=networks.filter(n=>n.status==='approved'&&n.enabled===true);
    const pending=networks.filter(n=>n.status==='applied');
    const products=productResult.data||[];
    const published=products.filter(p=>p.is_published===true&&String(p.affiliate_url||'').startsWith('https://'));
    const lines=[
     'AFFILIATE PARTNER RECRUITMENT PLAN — LOCAL DATABASE REVIEW',
     'Research sources: Veltora network records, tracked clicks, product catalogue and saved CJ Advertiser Lookup prospects. No advertiser applications are submitted by this report.',
     'Network accounts recorded: '+networks.length+'. Approved and enabled: '+approved.length+'. Applications marked submitted: '+pending.length+'.',
     'Published products with HTTPS affiliate destinations: '+published.length+'. Total products: '+products.length+'.',
     'Tracked outbound clicks in the last 7 days: '+(clickResult.count||0)+'.',
     '',
     ...cjProspectLines,
     cjProspectReadError?'CJ prospect read warning: '+cjProspectReadError:'CJ prospect data read: successful.',
     '',
     'PRIORITY ACTIONS',
     approved.length?'1. Verify provider credentials and tracking-link generation for: '+approved.map(n=>n.display_name).join(', ')+'.':'1. Secure at least one real affiliate approval through the network or an official merchant publisher portal; do not represent a prospect as approved.',
     pending.length?'2. Follow up on submitted applications: '+pending.map(n=>n.display_name).join(', ')+'.':'2. Apply only through official network or brand publisher portals; record the actual submitted status after you submit.',
     published.length?'3. Audit the existing published catalog and confirm every link is a valid network-issued tracking link.':'3. Do not publish products yet. First obtain a genuine approved partner relationship and a working tracking URL.',
     '4. After approval, add the publisher ID and provider-issued API/feed credentials through Multi-Network Control. Never paste secrets into task commands.',
     '5. Import only real products from the approved merchant feed/API, then manually review facts, pricing and destination before publishing.',
     '',
     'BRAND INTRODUCTION DRAFT — OWNER REVIEW REQUIRED',
     'Subject: Publisher partnership enquiry — Veltora Global',
     'Hello Partnerships Team,',
     'Veltora Global is an affiliate product-discovery website. We are interested in applying to your publisher or affiliate programme. Could you please share the official publisher application link and the requirements for publishers based in Bangladesh?',
     'Website: https://veltora-global.netlify.app/',
     'Publisher: Asif Sikder',
     'Thank you,',
     'Veltora Global Partnerships',
     '',
     'SAFETY: No brand was contacted, no application was submitted, no account status or product data was changed, and no approval or commission is claimed.'
    ];
    status='completed';result=lines.join('\n');
   }else if(agentId==='product-quality-agent'){
    agent='product-quality-agent';
    const {data:products,error:productsError}=await db.from('products')
     .select('id,title,affiliate_url,merchant_url,link_verified_at,is_published,affiliate_network,network_product_id')
     .order('created_at',{ascending:false}).limit(1000);
    if(productsError)throw productsError;
    const productIds=(products||[]).map(row=>row.id).filter(Boolean);
    let markets=[];
    if(productIds.length){
     const {data,error:marketError}=await db.from('product_market_availability')
      .select('product_id,country_code,availability_status,evidence_type,verified_at,expires_at,stock_status,stock_checked_at,stock_expires_at')
      .in('product_id',productIds);
     if(marketError)throw marketError;
     markets=data||[];
    }
    const audit=auditCatalogQuality(products||[],markets,new Date());
    status='completed';
    result=[
     'PRODUCT LINK & COUNTRY AVAILABILITY QUALITY AUDIT — READ ONLY',
     'Products inspected: '+audit.total+'. Provider-issued tracking links verified: '+audit.linkVerified+'. Missing/invalid/unverified tracking links: '+audit.linkBlocked+'.',
     'Products with fresh country availability evidence: '+audit.marketVerified+'. Products with no eligible country evidence: '+audit.marketBlocked+'.',
     'Fresh stock observations: '+audit.stockFresh+'. Stale/unknown stock observations: '+audit.stockUnverified+'.',
     'Publish-ready by link and market evidence gates: '+audit.publishReady+'. Still blocked: '+audit.blocked+'.',
     '',
     'BLOCKERS (first 30):',
     audit.issues.slice(0,30).map(issue=>'['+issue.code+'] '+issue.title+' — '+issue.detail).join('\\n')||'No link/market evidence blockers found in the inspected records.',
     '',
     'AUTOMATION: CJ provider ingestion refreshes official tracking-link issuance and CJ serviceable-country/stock evidence on its scheduled cycle. Unsupported networks remain paused until official API/feed contracts and credentials are connected. This audit does not click affiliate URLs, invent countries, or publish products.'
    ].join('\\n');
   }else if(agentId==='affiliate-auditor'){
    agent='affiliate-auditor';
    const {data:products,error:e}=await db.from('products').select('id,title,affiliate_url,is_published').limit(1000);if(e)throw e;
    const invalid=(products||[]).filter(p=>!/^https:\/\//i.test(p.affiliate_url||''));
    const drafts=(products||[]).filter(p=>p.is_published===false);
    status='completed';result=`Affiliate link audit complete. Products checked: ${products?.length||0}. HTTPS affiliate links: ${(products||[]).length-invalid.length}. Invalid or missing links: ${invalid.length}. Draft products: ${drafts.length}. No product records were changed.`;
   }else if(agentId==='catalog-manager'){
    agent='catalog-manager';const {data:p,error:e}=await db.from('products').select('id,is_published');if(e)throw e;
    const total=p?.length||0,published=(p||[]).filter(x=>x.is_published===true).length;status='completed';result=`Catalog report complete. Total products: ${total}. Published: ${published}. Draft: ${total-published}. Read-only report; no records changed.`;
   }else if(agentId==='analytics-agent'){
    agent='analytics-agent';
    let commissionSync={status:'not_run',synced:0,message:'CJ commission sync was not run.'};
    try{commissionSync=await syncCjCommissions(db);}catch(error){commissionSync={status:'error',synced:0,message:String(error?.message||'CJ commission sync failed.').slice(0,220)};}
    const [clickResult,conversionResult]=await Promise.all([
     db.from('affiliate_clicks').select('id,clicked_at'),
     db.from('affiliate_conversions').select('status,payout_status,commission_amount,currency,network_name')
    ]);
    if(clickResult.error)throw clickResult.error;
    if(conversionResult.error)throw conversionResult.error;
    const conversions=conversionResult.data||[];
    const approved=conversions.filter(row=>row.status==='approved');
    const pending=conversions.filter(row=>row.status==='pending');
    const rejected=conversions.filter(row=>row.status==='rejected');
    const preparedForPayment=conversions.filter(row=>row.payout_status==='prepared_for_payment');
    const inPayoutCycle=conversions.filter(row=>row.payout_status==='in_payout_cycle');
    const approvedUsd=approved.filter(row=>row.currency==='USD').reduce((sum,row)=>sum+Number(row.commission_amount||0),0);
    status=commissionSync.status==='error'?'failed':'completed';
    result=[
     'AFFILIATE ANALYTICS & COMMISSION SYNC',
     'CJ Commission Detail API sync: '+commissionSync.status+'. Records processed: '+Number(commissionSync.synced||0)+'. Pages: '+Number(commissionSync.pages||0)+'.',
     commissionSync.message,
     'Recorded outbound clicks: '+(clickResult.data?.length||0)+'.',
     'Commission ledger: '+conversions.length+' total records; '+approved.length+' approved; '+pending.length+' pending; '+rejected.length+' rejected.',
     'Net approved USD commission recorded (including provider corrections): ' + approvedUsd.toFixed(2) + ' USD.',
     'Only accepted/locked/closed transactions count as approved. Pending transactions are not withdrawable income; actual payout timing and withdrawals remain controlled by CJ.',
     'CJ payout stages: ' + preparedForPayment.length + ' prepared for payment; ' + inPayoutCycle.length + ' in payout cycle. Confirm actual available funds in the CJ publisher payout dashboard.',
    ].join('\n');
   }else if(agentId==='catalog-ingestion-agent'){
    agent='catalog-ingestion-agent';
    const [accountResult,credentialResult]=await Promise.all([
     db.from('affiliate_network_accounts').select('id,network_key,display_name,status,enabled').order('display_name',{ascending:true}),
     db.from('affiliate_network_credentials').select('network_account_id,connection_status')
    ]);
    if(accountResult.error)throw accountResult.error;
    if(credentialResult.error)throw credentialResult.error;
    const plans=planProviderRuns(accountResult.data||[],credentialResult.data||[]);
    const ready=plans.filter(item=>item.status==='ready');
    const cjPlan=ready.find(item=>item.networkKey==='cj');
    let cjResult={status:'not_run',imported:0,skipped:0,message:'CJ adapter was not eligible for this run.'};
    if(cjPlan){
     // Let provider failures reach the durable task retry policy. Do not convert
     // transient API errors into a successful task that silently stops retrying.
     cjResult=await syncJoinedCjDrafts(db);
    }
    const counts={ready:ready.length,imported:Number(cjResult.imported||0),skipped:Number(cjResult.skipped||0)};
    const report=plans.map(item=>'['+item.networkKey+' · '+item.status+'] '+item.displayName+' — '+item.reason).join('\n');
    status='completed';
    result=[
     'VELTORA AI CATALOG & AFFILIATE NETWORK INGESTION REPORT',
     'Network accounts inspected: '+plans.length+'. Ready adapters: '+counts.ready+'.',
     'Provider adapters are isolated; API connectivity never changes publisher approval.',
     'CJ batch: '+cjResult.status+'. Imported drafts: '+counts.imported+'. Skipped: '+counts.skipped+'.',
     'Feed page: '+Number(cjResult.page_offset||0)+'. Next page offset: '+Number(cjResult.next_offset||0)+'. More pages pending: '+(cjResult.has_more===true?'yes':'no')+'. Total feed records reported: '+Number(cjResult.total_feed_records||0)+'.',
     'Current advertiser: '+String(cjResult.advertiser_name||cjResult.advertiser_id||'not selected')+'. Advertisers checked this run: '+Number(cjResult.advertisers_checked||0)+'. Provider pagination blocked: '+(cjResult.blocked===true?'yes — CJ nextPage token was not returned; owner review required':'no')+'.',
     String(cjResult.message||''),
     '',
     'NETWORK STATUS',
     report||'No affiliate network accounts are registered.',
     '',
     'SAFETY: Product imports remain unpublished. Only official provider tracking URLs and explicit country/stock evidence are accepted. Unsupported adapters are not called; no credentials or approval statuses were changed.'
    ].join('\n');
   }else if(agentId==='ceo-orchestrator'){
    agent='ceo-orchestrator';
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const [products,networks,clicks,approved,pending,ads,tasks,agentHandoffs]=await Promise.all([
     db.from('products').select('id,is_published',{count:'exact'}),
     db.from('affiliate_network_accounts').select('id,display_name,status,enabled'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since),
     db.from('affiliate_conversions').select('id,commission_amount,currency',{count:'exact'}).eq('status','approved'),
     db.from('affiliate_conversions').select('id',{count:'exact',head:true}).eq('status','pending'),
     db.from('site_settings').select('value').eq('key','adsense').maybeSingle(),
     db.from('ai_tasks').select('id,status').gte('created_at',since),
     db.from('ai_tasks').select('id,agent_name,title,status,result,created_at')
      .in('agent_name',['market-research','product-research','catalog-ingestion-agent','product-quality-agent','seo-agent','content-agent','marketing-agent','consumer-psychology-agent','affiliate-auditor','catalog-manager','analytics-agent'])
      .in('status',['completed','failed','needs_approval'])
      .gte('created_at',new Date(Date.now()-24*60*60*1000).toISOString())
      .order('created_at',{ascending:true}).limit(20)
    ]);
    const failed=[products,networks,clicks,approved,pending,ads,tasks,agentHandoffs].find(x=>x.error);
    if(failed)throw failed.error;
    const published=(products.data||[]).filter(p=>p.is_published===true).length;
    const networkRows=networks.data||[];
    const enabledNetworks=networkRows.filter(n=>n.enabled===true&&n.status==='approved').length;
    const approvedUsd=(approved.data||[]).filter(x=>x.currency==='USD').reduce((sum,x)=>sum+Number(x.commission_amount||0),0);
    const adsEnabled=ads.data?.value?.enabled===true;
    const taskRows=tasks.data||[];
    const handoffRows=agentHandoffs.data||[];
    const handoffReport=handoffRows.length
     ?handoffRows.map(row=>'['+row.agent_name+' · '+row.status+'] '+row.title+'\n'+String(row.result||'No result text recorded.').slice(0,900)).join('\n\n')
     :'No specialist-agent handoff reports were completed in the last 24 hours.';
    status='completed';
    result=[
     'CEO OPERATIONS SNAPSHOT — READ ONLY',
     'Catalog: '+(products.count||0)+' total product(s); '+published+' published.',
     'Affiliate networks: '+networkRows.length+' registered; '+enabledNetworks+' marked approved and enabled.',
     'Tracked outbound clicks (last 7 days): '+(clicks.count||0)+'.',
     'Approved conversions: '+(approved.count||0)+'; approved USD commission recorded: $'+approvedUsd.toFixed(2)+'.',
     'Pending conversions: '+(pending.count||0)+'.',
     'Display ads: '+(adsEnabled?'enabled in settings (publisher approval/serving still must be verified)':'not enabled in settings')+'.',
     'AI tasks created in last 7 days: '+taskRows.length+'; queued: '+taskRows.filter(x=>x.status==='queued').length+'; failed: '+taskRows.filter(x=>x.status==='failed').length+'.',
     '',
     'SPECIALIST AGENT HANDOFFS — shared task ledger, latest 24 hours:',
     handoffReport,
     '',
     'CEO NEXT-ACTION RULE: resolve upstream blockers first; do not ask marketing/content agents to promote products until Product Research and Affiliate Auditor confirm publishable product data. SEO may optimize only real indexable pages. Analytics reports provider-confirmed commissions only.',
     'Priority: obtain a genuine approved affiliate relationship, verify provider-issued tracking and country-specific availability, publish only eligible products, then grow qualified organic traffic.',
     'No records or settings were changed by this CEO summary.'
    ].join('\n');
   }else if(agentId==='product-research'){
    agent='product-research';
    const cjSync={status:'delegated_to_catalog_ingestion_agent',joined_advertisers:0,imported:0,images_saved:0,skipped:0,message:'Product import and stock sync are managed by the central Catalog Ingestion Agent.'};
    let cjProspects={status:'not_run',saved_count:0,message:'CJ prospect discovery was not run.'};
    try { cjProspects=await discoverCjAdvertiserProspects(db); }
    catch(error) { cjProspects={status:'error',saved_count:0,message:String(error?.message||'CJ prospect discovery failed.').slice(0,220)}; }
    const [productsResult,networksResult]=await Promise.all([
     db.from('products').select('id,title,description,category,image_url,affiliate_url,is_published,partner_name').limit(500),
     db.from('affiliate_network_accounts').select('display_name,status,enabled').order('display_name',{ascending:true})
    ]);
    if(productsResult.error)throw productsResult.error;
    if(networksResult.error)throw networksResult.error;
    const products=productsResult.data||[],networks=networksResult.data||[];
    const approved=networks.filter(n=>n.status==='approved'&&n.enabled===true);
    const published=products.filter(p=>p.is_published===true);
    const gaps=products.filter(p=>!p.description||!p.image_url||!p.category||!/^https:\/\//.test(p.affiliate_url||''));
    status='completed';
    result=[
     'PRODUCT RESEARCH REPORT — EXISTING VELTORA DATA ONLY',
     'Products reviewed: '+products.length+'. Published: '+published.length+'. Approved and enabled affiliate networks: '+approved.length+'.',
     'CJ automatic sync: '+cjSync.status+'. Joined advertisers: '+Number(cjSync.joined_advertisers||0)+'. New products imported: '+Number(cjSync.imported||0)+'. Images saved: '+Number(cjSync.images_saved||0)+'. Auto-published: 0 (owner review required). Skipped: '+Number(cjSync.skipped||0)+'.',
     'IMPORT STATUS: '+(Number(cjSync.imported||0)>0?'REAL PRODUCT DRAFTS IMPORTED':(cjSync.status==='no_joined_advertisers'?'BLOCKED — no joined and active CJ advertiser programme':(cjSync.status==='relationship_unverified'?'BLOCKED — CJ advertiser relationship could not be verified':(cjSync.status==='pid_not_active_for_publisher'?'BLOCKED — supplied PID is not active for this CJ publisher':(cjSync.status==='pid_verification_failed'?'BLOCKED — CJ could not verify the supplied PID':(cjSync.status==='no_valid_products_imported'?'BLOCKED — all returned candidates failed validation or were duplicates':'BLOCKED/NOT RUN — '+String(cjSync.status||'unknown')))))))+'.',
     'CJ promotional property verification: '+JSON.stringify(cjSync.promotional_property||{status:cjSync.status,promotional_property_id:cjSync.promotional_property_id||null})+'.',
     'CJ joined advertiser samples: '+JSON.stringify(cjSync.advertiser_samples||[]) +'.',
     'CJ click URL diagnostics: '+JSON.stringify(cjSync.tracking_link_diagnostics||{})+'.',
     'CJ sample product link states: '+JSON.stringify(cjSync.sample_tracking_link_states||[]) +'.',
     'IMPORT SKIP REASONS: '+JSON.stringify(cjSync.skip_reasons||{})+'.',
     'CJ daily non-joined advertiser discovery: '+cjProspects.status+'. Total matched: '+Number(cjProspects.total_matched||0)+'. Pages scanned: '+(cjProspects.pages_scanned||[]).join(', ')+'. Records saved or refreshed: '+Number(cjProspects.saved_count||0)+'.',
     cjProspects.message,
     cjSync.message,
     'Catalog gaps (missing description, image, category or HTTPS affiliate URL): '+gaps.length+'.',
     'Non-joined CJ product previews remain research-only; no non-joined products were imported or published.',
     'NEXT ACTIONS',
     approved.length?'1. Use approved network feeds or merchant-provided product data for candidate products.':'1. Obtain a genuine affiliate approval before sourcing or publishing products.',
     '2. Prioritise products with complete merchant facts, usable images, clear category and official tracking links.',
     '3. Manually verify product claims, current price and destination before publication.',
     'Publication is counted only when a new database row was actually inserted with the image, description, HTTPS tracking URL and positive advertiser EPC gate satisfied. No unsupported trend, stock, delivery or commission-rate claims are made.'
    ].join('\n');
   }else if(agentId==='seo-agent'){
    agent='seo-agent';
    const {data:products,error}=await db.from('products').select('id,title,description,category,image_url,affiliate_url,is_published').limit(1000);
    if(error)throw error;
    const rows=products||[],published=rows.filter(p=>p.is_published===true);
    const missingTitle=published.filter(p=>!String(p.title||'').trim());
    const missingDescription=published.filter(p=>String(p.description||'').trim().length<80);
    const missingImage=published.filter(p=>!/^https:\/\//.test(p.image_url||''));
    const missingLink=published.filter(p=>!/^https:\/\//.test(p.affiliate_url||''));
    const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||'https://veltora-global.netlify.app';
    const technical=await runTechnicalSeoAudit(siteUrl);
    status='completed';
    result=[
     technical.report,
     'Published products checked: '+published.length+'.',
     'Missing titles: '+published.filter(p=>!String(p.title||'').trim()).length+'. Missing/short descriptions (<80 characters): '+missingDescription.length+'. Missing HTTPS images: '+missingImage.length+'. Missing HTTPS affiliate links: '+missingLink.length+'.',
     'No metadata, product, publishing or site settings were changed.'
    ].join('\n');
   }else if(agentId==='content-agent'){
    agent='content-agent';
    const {data:products,error:productError}=await db.from('products').select('id,title,description,category,image_url,affiliate_url,partner_name').eq('is_published',true).limit(100);
    if(productError)throw productError;
    const valid=(products||[]).filter(p=>/^https:\/\//.test(p.affiliate_url||''));
    if(!valid.length){
     status='completed';
     result='CONTENT DRAFT REVIEW: No published products with verified HTTPS affiliate links are available. No product-specific article or social copy was generated to avoid invented claims. Add real approved affiliate products first. No content was published.';
    }else{
     const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
     const {count,error:clickError}=await db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since);
     if(clickError)throw clickError;
     const draft=await buildMarketingDraft(valid,count||0);
     status='completed';
     result='CONTENT DRAFT — OWNER REVIEW REQUIRED\n\n'+draft.text+'\n\nNo content was published and no external account was accessed.';
    }
   }else if(agentId==='security-auditor'){
    agent='security-auditor';status='needs_approval';result='Security review requires a separate verified database-policy inspection. No settings were changed.';
   }
   if(status==='needs_approval'){
    const {error:approvalError}=await db.from('agent_approval_requests').upsert({
     task_id:task.id,agent_name:agent,
     action_type:mentionsSocialPlatform?'social_account_or_publishing':'external_or_unconfigured_action',
     title:('অনুমতির অনুরোধ: '+String(task.title||task.command||'এজেন্টের অনুমতি প্রয়োজন')).slice(0,180),
     explanation:String(agentId==='social-agent'
      ? 'সামাজিক মাধ্যমের অ্যাকাউন্ট সংযোগ বা প্রকাশের অনুমতি প্রয়োজন। অফিসিয়াল OAuth সংযোগ ও প্ল্যাটফর্মের অনুমোদন ছাড়া এজেন্ট অ্যাকাউন্ট তৈরি বা পোস্ট করতে পারবে না।'
      : agentId==='security-auditor'
       ? 'নিরাপত্তা পর্যালোচনার জন্য আলাদা যাচাইকৃত ডেটাবেস-পলিসি পরীক্ষা প্রয়োজন। যাচাই ছাড়া কোনো নিরাপত্তা সেটিং পরিবর্তন করা হবে না।'
       : 'এই কাজটি চালানোর আগে এজেন্টের প্রয়োজনীয় সংযোগ বা মালিকের অনুমতি দরকার। নিচে এজেন্টের দেওয়া বিস্তারিত কারণ দেওয়া হলো।\\n\\n'+String(result||'কোনো অতিরিক্ত বিবরণ পাওয়া যায়নি।')).slice(0,4000),
     risk_level:mentionsSocialPlatform?'high':'medium',
     requested_payload:{task_id:task.id,agent_name:agent,command:String(task.command||'').slice(0,2000)},
     status:'pending'
    },{onConflict:'task_id',ignoreDuplicates:true});
    if(approvalError)throw approvalError;
   }
   const {error:finishError}=await db.from('ai_tasks').update({agent_name:agent,status,result,locked_at:null,next_retry_at:null,last_error:'',updated_at:new Date().toISOString()}).eq('id',task.id).eq('status','running');
   if(finishError)throw finishError;
   activeTaskId=null;
   if(status==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:result.slice(0,4000)});
   results.push({id:task.id,agent,status,result});
  }
  return NextResponse.json({ok:true,processed:results.length,results});
 }catch(e){
  if(activeDb&&activeTaskId){
   const safeMessage=String(e?.message||'Unexpected worker error.').slice(0,300);
   const retry=canRetryTask(activeAttemptCount,activeMaxAttempts);
   const retryAt=retry?nextRetryAt(activeAttemptCount):null;
   await activeDb.from('ai_tasks').update({
    status:retry?'queued':'failed',locked_at:null,next_retry_at:retryAt,last_error:safeMessage,
    result:retry?'Worker error; retry '+activeAttemptCount+'/'+activeMaxAttempts+' scheduled for '+retryAt+'. Error: '+safeMessage
     :'Worker failed after '+activeAttemptCount+' attempt(s). Manual review required. Error: '+safeMessage,
    updated_at:new Date().toISOString()
   }).eq('id',activeTaskId).eq('status','running');
  }
  return NextResponse.json({error:e.message||'Worker failed.'},{status:500});
 }
}
