import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb, safeEqual } from '../../../lib/server-admin';
import { discoverCjAdvertiserProspects } from '../../../lib/server-cj-prospects';
import { syncCjCommissions } from '../../../lib/server-cj-commissions';

export const runtime='nodejs';

async function authorized(req){
 const cookieStore=await cookies();
 const token=cookieStore.get(adminCookieName())?.value;
 if(verifyAdminSession(token))return true;
 const secret=process.env.CRON_SECRET,auth=req.headers.get('authorization')||'';
 return !!secret&&safeEqual(auth,`Bearer ${secret}`);
}

async function buildMarketingDraft(products,clicks){
 const key=process.env.GEMINI_API_KEY;
 const safeProducts=products.slice(0,12).map(p=>({
  title:p.title,category:p.category||'General',description:String(p.description||'').slice(0,240),seller:p.partner_name||'Partner seller'
 }));
 if(key){
  try{
   const model=new GoogleGenerativeAI(key).getGenerativeModel({model:'gemini-2.5-flash'});
   const prompt=`You are Veltora Global's organic growth strategist for a US-focused affiliate discovery storefront.
Create a practical daily marketing pack using ONLY the verified product facts below.
Do not invent prices, discounts, ratings, reviews, shipping promises, product benefits, availability, certifications, or seller claims.
Do not claim Veltora sells or fulfils products. The partner seller handles checkout and delivery.
Write in natural US English. Include:
1) today's growth objective and target audience;
2) one SEO title (max 60 chars) and meta description (max 155 chars);
3) one ready-to-review Instagram/Facebook caption with a clear CTA and relevant hashtags;
4) a 20-second short-video script;
5) three organic actions for today and a simple KPI to watch.
Mark every social item as DRAFT — DO NOT PUBLISH AUTOMATICALLY.
Do not recommend paid ads or paid tools.
Verified published products: ${JSON.stringify(safeProducts)}
Outbound affiliate clicks in last 7 days: ${clicks}`;
   const response=await model.generateContent(prompt);
   const generated=String(response.response.text()||'').trim().slice(0,6000);
   if(generated)return {text:generated,mode:'Gemini AI generated draft'};
  }catch(e){
   return {text:makeFallback(safeProducts,clicks)+`\n\nAI provider attempt failed; this is a template-based fallback. Error: ${String(e.message||'provider unavailable').slice(0,180)}`,mode:'Template fallback'};
  }
 }
 return {text:makeFallback(safeProducts,clicks)+'\n\nGemini API key is not configured; this is a template-based draft, not model-generated AI copy.',mode:'Template fallback'};
}


function decryptAffiliatePayload(value) {
 const [version,iv,tag,data]=String(value||'').split('.');
 if(version!=='v1'||!iv||!tag||!data)throw new Error('Stored CJ credentials have an unsupported format.');
 const raw=Buffer.from(process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY||'','base64');
 if(raw.length!==32)throw new Error('Affiliate credential encryption is not configured.');
 const decipher=createDecipheriv('aes-256-gcm',raw,Buffer.from(iv,'base64'));
 decipher.setAuthTag(Buffer.from(tag,'base64'));
 return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data,'base64')),decipher.final()]).toString('utf8'));
}
function cjXmlValue(block,tag){
 const match=block.match(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','i'));
 if(!match)return '';
 return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
  .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&quot;/g,'"').replace(/&apos;/g,"'").trim();
}
async function syncJoinedCjDrafts(db){
 const {data:account,error:accountError}=await db.from('affiliate_network_accounts')
  .select('id').eq('network_key','cj').maybeSingle();
 if(accountError)throw accountError;
 if(!account)return {status:'not_configured',message:'CJ network account record is missing.'};
 const {data:saved,error:savedError}=await db.from('affiliate_network_credentials')
  .select('encrypted_payload,connection_status').eq('network_account_id',account.id).maybeSingle();
 if(savedError)throw savedError;
 if(!saved?.encrypted_payload||saved.connection_status!=='connected')
  return {status:'not_connected',message:'CJ credentials are not connected in the secure vault.'};
 const credentials=decryptAffiliatePayload(saved.encrypted_payload);
 const pat=String(credentials.api_token||'').trim();
 const cid=String(credentials.company_id||'').trim();
 const pid=String(credentials.promotional_property_id||'').trim();
 if(!pat||!/^\d+$/.test(cid)||!/^\d+$/.test(pid))
  return {status:'invalid_credentials',message:'CJ PAT, CID or PID is missing or invalid.'};
 let advertisers=[];
 let productResult=null;
 let lookupFailed=false;
 try{
  const lookupUrl=new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
  lookupUrl.searchParams.set('requestor-cid',cid);
  lookupUrl.searchParams.set('advertiser-ids','joined');
  lookupUrl.searchParams.set('page-number','1');
  lookupUrl.searchParams.set('records-per-page','100');
  const lookup=await fetch(lookupUrl,{headers:{Authorization:'Bearer '+pat,Accept:'application/xml'},signal:AbortSignal.timeout(20000),cache:'no-store'});
  const xml=await lookup.text();
  if(!lookup.ok)throw new Error('CJ Advertiser Lookup returned HTTP '+lookup.status+'.');
  advertisers=[...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match=>{
   const block=match[1],cat=block.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1]||'';
   return {id:cjXmlValue(block,'advertiser-id'),name:cjXmlValue(block,'advertiser-name'),
    relationship:cjXmlValue(block,'relationship-status').toLowerCase(),
    accountStatus:cjXmlValue(block,'account-status').toLowerCase(),
    category:cjXmlValue(cat,'child')||cjXmlValue(cat,'parent')||'Other',
    epc:Number((cjXmlValue(block,'three-month-epc').match(/[-+]?(?:\d+\.?\d*|\.\d+)/)||[0])[0])||0};
  }).filter(a=>/^\d+$/.test(a.id)&&a.relationship==='joined'&&a.accountStatus==='active');
 }catch(error){
  lookupFailed=true;
  // Feed presence alone does not prove a joined relationship. Require CJ
  // to generate a valid HTTPS click URL for Veltora's configured PID.
  const feedResponse=await fetch('https://ads.api.cj.com/query',{
   method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},
   body:'{ productFeeds: productFeeds(companyId: "'+cid+'") { totalCount count resultList { adId feedName advertiserId productCount advertiserName } } }',
   signal:AbortSignal.timeout(20000),cache:'no-store'
  });
  const feedPayload=await feedResponse.json().catch(()=>({}));
  if(!feedResponse.ok||feedPayload.errors?.length||!feedPayload.data?.productFeeds)
   throw new Error('CJ Advertiser Lookup failed and Product Feed fallback could not load feed summaries.');
  const feeds=feedPayload.data.productFeeds.resultList||[];
  const rankedFeeds=[...feeds].filter(feed=>/^\d+$/.test(String(feed.adId||''))&&Number(feed.productCount||0)>0)
   .sort((a,b)=>Number(b.productCount||0)-Number(a.productCount||0));
  const adIds=rankedFeeds.slice(0,100).map(feed=>String(feed.adId));
  const scannedFeedCount=adIds.length;
  const feedByAdvertiser=new Map(feeds.map(feed=>[String(feed.advertiserId||''),feed]));
  let verified=[];
  if(adIds.length){
   const productQuery='{ products: products(companyId: "'+cid+'", adIds: ['+adIds.map(id=>'"'+id+'"').join(', ')+'], limit: 500) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+pid+'") { clickUrl } ... on Shopping { imageLink } } } }';
   const productResponse=await fetch('https://ads.api.cj.com/query',{
    method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},
    body:productQuery,signal:AbortSignal.timeout(30000),cache:'no-store'
   });
   const productPayload=await productResponse.json().catch(()=>({}));
   if(productResponse.ok&&!productPayload.errors?.length&&productPayload.data?.products){
    verified=(productPayload.data.products.resultList||[]).filter(product=>{
     try{return new URL(String(product?.linkCode?.clickUrl||'')).protocol==='https:';}catch{return false;}
    });
   }
  }
  productResult={totalCount:verified.length,resultList:verified,scannedFeedCount};
  const verifiedIds=new Set(verified.map(product=>String(product.advertiserId||'')));
  advertisers=[...verifiedIds].filter(id=>/^\d+$/.test(id)).map(id=>({
   id,name:String(feedByAdvertiser.get(id)?.advertiserName||'CJ advertiser'),
   relationship:'joined',accountStatus:'active',category:'CJ product feed',epc:0
  }));
 }
 if(!advertisers.length)return {
  status:lookupFailed?'tracking_link_unverified':'no_joined_advertisers',joined_advertisers:0,imported:0,skipped:0,
  message:lookupFailed
   ?'CJ feed summaries were reachable, but no valid HTTPS PID tracking link was returned after checking up to 100 feeds. This does not prove there are no joined advertisers; no products were imported.'
   :'CJ reports no joined and active advertiser programmes. No products were imported.'
 };
 const selected=advertisers.sort((a,b)=>b.epc-a.epc).slice(0,20);
 const partnerIds=selected.map(a=>'"'+a.id+'"').join(', ');
 if(!productResult){
  const query='{ products: products(companyId: "'+cid+'", partnerIds: ['+partnerIds+'], limit: 100) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+pid+'") { clickUrl } ... on Shopping { imageLink } } } }';
  const response=await fetch('https://ads.api.cj.com/query',{method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},body:query,signal:AbortSignal.timeout(25000),cache:'no-store'});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok||payload.errors?.length||!Array.isArray(payload.data?.products?.resultList))
   throw new Error('CJ Product Feed API could not return joined advertiser products.');
  productResult=payload.data.products;
 }
 const byId=new Map(selected.map(a=>[a.id,a]));
 let imported=0,skipped=0,autoPublished=0,imagesSaved=0;
 for(const product of productResult.resultList.slice(0,100)){
  const advertiser=byId.get(String(product.advertiserId||''));
  const clickUrl=String(product?.linkCode?.clickUrl||'');
  const imageCandidate=String(product?.imageLink||'');
  let imageUrl='';try{if(new URL(imageCandidate).protocol==='https:')imageUrl=imageCandidate;}catch{}
  const description=String(product.description||'').trim().slice(0,5000);
  const price=Number(product?.price?.amount);
  let valid=false;try{valid=new URL(clickUrl).protocol==='https:';}catch{}
  if(!advertiser||!product.id||!String(product.title||'').trim()||!valid||!Number.isFinite(price)||price<=0){skipped++;continue;}
  let merchantUrl='';
  try{const decoded=new URL(clickUrl).searchParams.get('url')||'';if(decoded&&new URL(decoded).protocol==='https:')merchantUrl=decoded;}catch{}
  const item={
   title:String(product.title).trim().slice(0,500),
   description,
   category:advertiser.category||'Other',
   supplier_price:price,selling_price:price,image_url:imageUrl,
   supplier_url:merchantUrl,affiliate_link:clickUrl,affiliate_url:clickUrl,
   partner_name:advertiser.name,merchant_url:merchantUrl,affiliate_network:'CJ Affiliate',
   commission_rate:null,commission_type:'unknown',is_published:Boolean(imageUrl&&description.length>=80&&advertiser.epc>0),
   link_verified_at:new Date().toISOString(),
   network_product_id:String(product.id),network_advertiser_id:String(product.advertiserId),
   network_catalog_id:String(product.catalogId||''),currency:String(product.price.currency||'USD').toUpperCase(),
   disclosure:'As an affiliate, Veltora Global may earn a commission from qualifying purchases.'
  };
  const {data:rows,error:upsertError}=await db.from('products').upsert(item,{onConflict:'affiliate_network,network_advertiser_id,network_product_id',ignoreDuplicates:true}).select('id');
  if(upsertError)throw new Error('CJ draft import failed safely: '+upsertError.message);
  if(rows?.length){imported++;if(item.image_url)imagesSaved++;if(item.is_published)autoPublished++;}else skipped++;
 }
 return {status:'synced',joined_advertisers:advertisers.length,advertisers_checked:selected.length,
  products_returned:productResult.resultList.length,imported,skipped,
  image_ready:productResult.resultList.filter(p=>/^https:\/\//i.test(String(p?.imageLink||''))).length,
  auto_published:autoPublished,images_saved:imagesSaved,
  message:'Only joined and active CJ programmes were used. Valid CJ click URLs were saved. Products are auto-published only when CJ supplies an HTTPS image, a substantial description and positive advertiser EPC; all others remain drafts. Commission rates are never invented.'};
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
 let activeDb=null,activeTaskId=null;
 try{
  const db=adminDb();
  activeDb=db;
  const {data:automationRow,error:automationError}=await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
  if(automationError)throw automationError;
  const automation=automationRow?.value||{};
  if(automation.emergency_stop===true||automation.auto_business_enabled===false)
   return NextResponse.json({ok:true,paused:true,reason:automation.emergency_stop===true?'Emergency Stop is active.':'Auto Business is paused.',processed:0,results:[]},{status:423});
  const {data:agentSettings,error:settingsError}=await db.from('agent_settings').select('id,display_name,enabled,integration_status');
  if(settingsError)throw settingsError;
  const settings=new Map((agentSettings||[]).map(agent=>[agent.id,agent]));
  // Durable daily work queue: every enabled, ready agent receives one scoped task per day.
  // The worker only executes capabilities implemented below; external account actions remain gated.
  const dailyJobs=[
   {id:'market-research',title:'Daily Partner & Network Readiness Review',command:'Affiliate partner recruitment planner: review current network account statuses, partner readiness and catalog opportunities. Prepare factual next-step recommendations and outreach draft. Do not contact brands or submit applications.'},
   {id:'product-research',title:'Daily Product Opportunity & Quality Review',command:'Execute the connected CJ workflow: discover non-joined advertiser prospects, sync joined and active advertiser products, save provider-issued HTTPS tracking links and images, and publish only products that pass the configured evidence gate. Report imported, updated, published, draft and skipped counts. Never claim demand/trend evidence unless a real source supplies it.'},
   {id:'seo-agent',title:'Daily SEO Catalog Audit',command:'SEO audit: review published product metadata, descriptions, images and affiliate destination readiness. Provide actionable recommendations; do not change records.'},
   {id:'content-agent',title:'Daily Product Content Draft Review',command:'Content draft: create factual product content drafts from published products with HTTPS affiliate links. Draft only; do not publish.'},
   {id:'marketing-agent',title:'Daily Organic Marketing Growth Review',command:'Daily marketing growth review: prepare SEO, social and organic campaign drafts from verified published products and measured clicks. Do not publish or spend money.'},
   {id:'affiliate-auditor',title:'Daily Affiliate Destination Audit',command:'Affiliate link audit: inspect product affiliate destinations and identify missing or invalid HTTPS links. Read-only; do not alter product records.'},
   {id:'catalog-manager',title:'Daily Catalog Integrity Report',command:'Catalog report: review product inventory, published and draft status, and catalog completeness. Read-only; do not alter records.'},
   {id:'analytics-agent',title:'Daily Affiliate Analytics & Commission Sync',command:'Sync the latest CJ publisher commission transactions through the official Commission Detail API, preserve pending/approved/rejected statuses and corrections, then report tracked clicks and commission totals. Never treat pending transactions as withdrawable income.'},
   {id:'ceo-orchestrator',title:'Daily CEO Operations Coordination',command:'CEO operations review: inspect current catalog, partner approvals, clicks, conversions, queued tasks and blockers. Prioritize the next safe actions; do not change settings.'}
  ];
  const dailyCutoff=new Date(Date.now()-23*60*60*1000).toISOString();
  for(const job of dailyJobs){
   const control=settings.get(job.id);
   if(!control?.enabled||control.integration_status!=='ready')continue;
   const {data:recent,error:recentError}=await db.from('ai_tasks')
    .select('id').eq('agent_name',job.id).gte('created_at',dailyCutoff).limit(1);
   if(recentError)throw recentError;
   if(recent?.length)continue;
   const {error:insertError}=await db.from('ai_tasks').insert({
    title:job.title,command:job.command,agent_name:job.id,status:'queued'
   });
   if(insertError)throw insertError;
  }
  const {data:tasks,error}=await db.from('ai_tasks').select('*').eq('status','queued').order('created_at',{ascending:true}).limit(20);
  if(error)throw error;
  const results=[];
  for(const task of tasks||[]){
   const {data:liveControl,error:liveControlError}=await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
   if(liveControlError)throw liveControlError;
   if(liveControl?.value?.emergency_stop===true||liveControl?.value?.auto_business_enabled===false)break;
   // Atomically claim only tasks that are still queued. This prevents a manual run
   // and the scheduled worker from executing the same task at the same time.
   const {data:claimed,error:claimError}=await db.from('ai_tasks')
    .update({status:'running',updated_at:new Date().toISOString()})
    .eq('id',task.id).eq('status','queued').select('id').maybeSingle();
   if(claimError)throw claimError;
   if(!claimed)continue;
   activeTaskId=task.id;
   const command=String(task.command||'').toLowerCase();
   let agent='ceo',status='needs_approval',result='This command needs a configured specialist or owner approval. No changes were made.';
   const configuredAgentIds=new Set(['market-research','product-research','seo-agent','content-agent','marketing-agent','affiliate-auditor','catalog-manager','analytics-agent','ceo-orchestrator']);
   let agentId=configuredAgentIds.has(task.agent_name)?task.agent_name:'ceo-orchestrator';
   const mentionsSocialPlatform=/(social media|facebook|instagram|tiktok|youtube|threads)/i.test(command);
   const requestsSocialAccount=/(account|page|profile|register|registration|create|open|setup|set up|খুলে|খুলো|একাউন্ট|অ্যাকাউন্ট|তৈরি)/i.test(command);
   if(!configuredAgentIds.has(task.agent_name)){
   if(mentionsSocialPlatform&&requestsSocialAccount)agentId='social-agent';
   else if(/affiliate partner|brand partnership|market research|recruitment|partner recruitment/.test(command))agentId='market-research';
   else if(/product research|research products|product opportunities|find products/.test(command))agentId='product-research';
   else if(/seo audit|seo review|search optimization|search engine/.test(command))agentId='seo-agent';
   else if(/content draft|write content|blog draft|product copy/.test(command))agentId='content-agent';
   else if(/marketing|campaign|seo|social|content|growth/.test(command))agentId='marketing-agent';
   else if(/affiliate|tracking link|deep link|link audit|link check/.test(command))agentId='affiliate-auditor';
   else if(/catalog|product inventory|product report/.test(command))agentId='catalog-manager';
   else if(/click|traffic|analytics|performance report/.test(command))agentId='analytics-agent';
   else if(/security|permission|privacy|rls/.test(command))agentId='security-auditor';
   }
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
   }else if(agentId==='market-research'){
    agent='market-research';
    const [networkResult,productResult,clickResult]=await Promise.all([
     db.from('affiliate_network_accounts').select('display_name,network_key,publisher_id,status,enabled,notes').order('display_name',{ascending:true}),
     db.from('products').select('id,is_published,affiliate_url'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',new Date(Date.now()-7*24*60*60*1000).toISOString())
    ]);
    const failed=[networkResult,productResult,clickResult].find(x=>x.error);
    if(failed)throw failed.error;
    const networks=networkResult.data||[];
    const approved=networks.filter(n=>n.status==='approved'&&n.enabled===true);
    const pending=networks.filter(n=>n.status==='applied');
    const products=productResult.data||[];
    const published=products.filter(p=>p.is_published===true&&String(p.affiliate_url||'').startsWith('https://'));
    const lines=[
     'AFFILIATE PARTNER RECRUITMENT PLAN — LOCAL DATABASE REVIEW',
     'Research mode: local account/catalog review only. No live external brand search was performed.',
     'Network accounts recorded: '+networks.length+'. Approved and enabled: '+approved.length+'. Applications marked submitted: '+pending.length+'.',
     'Published products with HTTPS affiliate destinations: '+published.length+'. Total products: '+products.length+'.',
     'Tracked outbound clicks in the last 7 days: '+(clickResult.count||0)+'.',
     '',
     'PRIORITY ACTIONS',
     approved.length?'1. Verify provider credentials and tracking-link generation for: '+approved.map(n=>n.display_name).join(', ')+'.':'1. Secure at least one real affiliate approval. Impact Marketplace access is not available on the current account; use brand-issued direct signup links or invitations where offered.',
     pending.length?'2. Follow up on submitted applications: '+pending.map(n=>n.display_name).join(', ')+'.':'2. Apply only through official network or brand publisher portals; record the actual submitted status after you submit.',
     published.length?'3. Audit the existing published catalog and confirm every link is a valid network-issued tracking link.':'3. Do not publish products yet. First obtain a genuine approved partner relationship and a working tracking URL.',
     '4. After approval, add the publisher ID and provider-issued API/feed credentials through Multi-Network Control. Never paste secrets into task commands.',
     '5. Import only real products from the approved merchant feed/API, then manually review facts, pricing and destination before publishing.',
     '',
     'BRAND INTRODUCTION DRAFT — OWNER REVIEW REQUIRED',
     'Subject: Publisher partnership enquiry — Veltora Global',
     'Hello Partnerships Team,',
     'Veltora Global is an affiliate product-discovery website. We are interested in applying to your publisher or affiliate programme. Could you please share the official publisher application link and the requirements for publishers based in Bangladesh?',
     'Website: https://veltora-global.vercel.app/',
     'Publisher: Asif Sikder',
     'Thank you,',
     'Veltora Global Partnerships',
     '',
     'SAFETY: No brand was contacted, no application was submitted, no account status or product data was changed, and no approval or commission is claimed.'
    ];
    status='completed';result=lines.join('\n');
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
   }else if(agentId==='ceo-orchestrator'){
    agent='ceo-orchestrator';
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const [products,networks,clicks,approved,pending,ads,tasks]=await Promise.all([
     db.from('products').select('id,is_published',{count:'exact'}),
     db.from('affiliate_network_accounts').select('id,display_name,status,enabled'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since),
     db.from('affiliate_conversions').select('id,commission_amount,currency',{count:'exact'}).eq('status','approved'),
     db.from('affiliate_conversions').select('id',{count:'exact',head:true}).eq('status','pending'),
     db.from('site_settings').select('value').eq('key','adsense').maybeSingle(),
     db.from('ai_tasks').select('id,status').gte('created_at',since)
    ]);
    const failed=[products,networks,clicks,approved,pending,ads,tasks].find(x=>x.error);
    if(failed)throw failed.error;
    const published=(products.data||[]).filter(p=>p.is_published===true).length;
    const networkRows=networks.data||[];
    const enabledNetworks=networkRows.filter(n=>n.enabled===true&&n.status==='approved').length;
    const approvedUsd=(approved.data||[]).filter(x=>x.currency==='USD').reduce((sum,x)=>sum+Number(x.commission_amount||0),0);
    const adsEnabled=ads.data?.value?.enabled===true;
    const taskRows=tasks.data||[];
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
     'Priority: connect and verify at least one approved affiliate network, publish real products with verified tracking links, then build measurable organic traffic.',
     'No records or settings were changed by this report.'
    ].join('\n');
   }else if(agentId==='product-research'){
    agent='product-research';
    const cjSync=await syncJoinedCjDrafts(db);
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
     'CJ automatic sync: '+cjSync.status+'. Joined advertisers: '+Number(cjSync.joined_advertisers||0)+'. New products imported: '+Number(cjSync.imported||0)+'. Images saved: '+Number(cjSync.images_saved||0)+'. Auto-published: '+Number(cjSync.auto_published||0)+'. Skipped: '+Number(cjSync.skipped||0)+'.',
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
    status='completed';
    result=[
     'SEO CATALOG AUDIT — DATABASE CHECK ONLY',
     'Published products checked: '+published.length+'.',
     'Missing/short descriptions (<80 characters): '+missingDescription.length+'. Missing HTTPS images: '+missingImage.length+'. Missing HTTPS affiliate links: '+missingLink.length+'.',
     'Recommendations: write unique factual descriptions; use descriptive product titles; add valid HTTPS product images; publish only with real approved affiliate destinations.',
     'Sitemap, robots.txt and public page HTTP status are not re-fetched by this worker, so this is not a full technical SEO crawl.',
     'No metadata, product or site settings were changed.'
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
   const {error:finishError}=await db.from('ai_tasks').update({agent_name:agent,status,result,updated_at:new Date().toISOString()}).eq('id',task.id).eq('status','running');
   if(finishError)throw finishError;
   activeTaskId=null;
   if(status==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:result.slice(0,4000)});
   results.push({id:task.id,agent,status,result});
  }
  return NextResponse.json({ok:true,processed:results.length,results});
 }catch(e){
  if(activeDb&&activeTaskId){
   const safeMessage=String(e?.message||'Unexpected worker error.').slice(0,300);
   await activeDb.from('ai_tasks').update({status:'failed',result:'Worker failed: '+safeMessage,updated_at:new Date().toISOString()}).eq('id',activeTaskId).eq('status','running');
  }
  return NextResponse.json({error:e.message||'Worker failed.'},{status:500});
 }
}
+approvedUsd.toFixed(2)+'.',
     'Only approved/locked/closed CJ transactions are treated as approved. Pending transactions are not withdrawable income; actual payout timing and withdrawals remain controlled by CJ.'
    ].join('\\n');
   }else if(agentId==='ceo-orchestrator'){
    agent='ceo-orchestrator';
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const [products,networks,clicks,approved,pending,ads,tasks]=await Promise.all([
     db.from('products').select('id,is_published',{count:'exact'}),
     db.from('affiliate_network_accounts').select('id,display_name,status,enabled'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since),
     db.from('affiliate_conversions').select('id,commission_amount,currency',{count:'exact'}).eq('status','approved'),
     db.from('affiliate_conversions').select('id',{count:'exact',head:true}).eq('status','pending'),
     db.from('site_settings').select('value').eq('key','adsense').maybeSingle(),
     db.from('ai_tasks').select('id,status').gte('created_at',since)
    ]);
    const failed=[products,networks,clicks,approved,pending,ads,tasks].find(x=>x.error);
    if(failed)throw failed.error;
    const published=(products.data||[]).filter(p=>p.is_published===true).length;
    const networkRows=networks.data||[];
    const enabledNetworks=networkRows.filter(n=>n.enabled===true&&n.status==='approved').length;
    const approvedUsd=(approved.data||[]).filter(x=>x.currency==='USD').reduce((sum,x)=>sum+Number(x.commission_amount||0),0);
    const adsEnabled=ads.data?.value?.enabled===true;
    const taskRows=tasks.data||[];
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
     'Priority: connect and verify at least one approved affiliate network, publish real products with verified tracking links, then build measurable organic traffic.',
     'No records or settings were changed by this report.'
    ].join('\n');
   }else if(agentId==='product-research'){
    agent='product-research';
    const cjSync=await syncJoinedCjDrafts(db);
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
     'CJ automatic sync: '+cjSync.status+'. Joined advertisers: '+Number(cjSync.joined_advertisers||0)+'. New products imported: '+Number(cjSync.imported||0)+'. Images saved: '+Number(cjSync.images_saved||0)+'. Auto-published: '+Number(cjSync.auto_published||0)+'. Skipped: '+Number(cjSync.skipped||0)+'.',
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
    status='completed';
    result=[
     'SEO CATALOG AUDIT — DATABASE CHECK ONLY',
     'Published products checked: '+published.length+'.',
     'Missing/short descriptions (<80 characters): '+missingDescription.length+'. Missing HTTPS images: '+missingImage.length+'. Missing HTTPS affiliate links: '+missingLink.length+'.',
     'Recommendations: write unique factual descriptions; use descriptive product titles; add valid HTTPS product images; publish only with real approved affiliate destinations.',
     'Sitemap, robots.txt and public page HTTP status are not re-fetched by this worker, so this is not a full technical SEO crawl.',
     'No metadata, product or site settings were changed.'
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
   const {error:finishError}=await db.from('ai_tasks').update({agent_name:agent,status,result,updated_at:new Date().toISOString()}).eq('id',task.id).eq('status','running');
   if(finishError)throw finishError;
   activeTaskId=null;
   if(status==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:result.slice(0,4000)});
   results.push({id:task.id,agent,status,result});
  }
  return NextResponse.json({ok:true,processed:results.length,results});
 }catch(e){
  if(activeDb&&activeTaskId){
   const safeMessage=String(e?.message||'Unexpected worker error.').slice(0,300);
   await activeDb.from('ai_tasks').update({status:'failed',result:'Worker failed: '+safeMessage,updated_at:new Date().toISOString()}).eq('id',activeTaskId).eq('status','running');
  }
  return NextResponse.json({error:e.message||'Worker failed.'},{status:500});
 }
}
+approvedUsd.toFixed(2)+'.',
     'CJ payout stages: '+preparedForPayment.length+' prepared for payment; '+inPayoutCycle.length+' in payout cycle. Confirm actual available funds in the CJ publisher payout dashboard.',
     'Only accepted/locked/closed transactions count as approved. Pending transactions are not withdrawable income; actual payout timing and withdrawals remain controlled by CJ.'
    ].join('\n');
   }else if(agentId==='ceo-orchestrator'){
    agent='ceo-orchestrator';
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const [products,networks,clicks,approved,pending,ads,tasks]=await Promise.all([
     db.from('products').select('id,is_published',{count:'exact'}),
     db.from('affiliate_network_accounts').select('id,display_name,status,enabled'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since),
     db.from('affiliate_conversions').select('id,commission_amount,currency',{count:'exact'}).eq('status','approved'),
     db.from('affiliate_conversions').select('id',{count:'exact',head:true}).eq('status','pending'),
     db.from('site_settings').select('value').eq('key','adsense').maybeSingle(),
     db.from('ai_tasks').select('id,status').gte('created_at',since)
    ]);
    const failed=[products,networks,clicks,approved,pending,ads,tasks].find(x=>x.error);
    if(failed)throw failed.error;
    const published=(products.data||[]).filter(p=>p.is_published===true).length;
    const networkRows=networks.data||[];
    const enabledNetworks=networkRows.filter(n=>n.enabled===true&&n.status==='approved').length;
    const approvedUsd=(approved.data||[]).filter(x=>x.currency==='USD').reduce((sum,x)=>sum+Number(x.commission_amount||0),0);
    const adsEnabled=ads.data?.value?.enabled===true;
    const taskRows=tasks.data||[];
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
     'Priority: connect and verify at least one approved affiliate network, publish real products with verified tracking links, then build measurable organic traffic.',
     'No records or settings were changed by this report.'
    ].join('\n');
   }else if(agentId==='product-research'){
    agent='product-research';
    const cjSync=await syncJoinedCjDrafts(db);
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
     'CJ automatic sync: '+cjSync.status+'. Joined advertisers: '+Number(cjSync.joined_advertisers||0)+'. New products imported: '+Number(cjSync.imported||0)+'. Images saved: '+Number(cjSync.images_saved||0)+'. Auto-published: '+Number(cjSync.auto_published||0)+'. Skipped: '+Number(cjSync.skipped||0)+'.',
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
    status='completed';
    result=[
     'SEO CATALOG AUDIT — DATABASE CHECK ONLY',
     'Published products checked: '+published.length+'.',
     'Missing/short descriptions (<80 characters): '+missingDescription.length+'. Missing HTTPS images: '+missingImage.length+'. Missing HTTPS affiliate links: '+missingLink.length+'.',
     'Recommendations: write unique factual descriptions; use descriptive product titles; add valid HTTPS product images; publish only with real approved affiliate destinations.',
     'Sitemap, robots.txt and public page HTTP status are not re-fetched by this worker, so this is not a full technical SEO crawl.',
     'No metadata, product or site settings were changed.'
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
   const {error:finishError}=await db.from('ai_tasks').update({agent_name:agent,status,result,updated_at:new Date().toISOString()}).eq('id',task.id).eq('status','running');
   if(finishError)throw finishError;
   activeTaskId=null;
   if(status==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:result.slice(0,4000)});
   results.push({id:task.id,agent,status,result});
  }
  return NextResponse.json({ok:true,processed:results.length,results});
 }catch(e){
  if(activeDb&&activeTaskId){
   const safeMessage=String(e?.message||'Unexpected worker error.').slice(0,300);
   await activeDb.from('ai_tasks').update({status:'failed',result:'Worker failed: '+safeMessage,updated_at:new Date().toISOString()}).eq('id',activeTaskId).eq('status','running');
  }
  return NextResponse.json({error:e.message||'Worker failed.'},{status:500});
 }
}
+approvedUsd.toFixed(2)+'.',
     'Only approved/locked/closed CJ transactions are treated as approved. Pending transactions are not withdrawable income; actual payout timing and withdrawals remain controlled by CJ.'
    ].join('\\n');
   }else if(agentId==='ceo-orchestrator'){
    agent='ceo-orchestrator';
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const [products,networks,clicks,approved,pending,ads,tasks]=await Promise.all([
     db.from('products').select('id,is_published',{count:'exact'}),
     db.from('affiliate_network_accounts').select('id,display_name,status,enabled'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since),
     db.from('affiliate_conversions').select('id,commission_amount,currency',{count:'exact'}).eq('status','approved'),
     db.from('affiliate_conversions').select('id',{count:'exact',head:true}).eq('status','pending'),
     db.from('site_settings').select('value').eq('key','adsense').maybeSingle(),
     db.from('ai_tasks').select('id,status').gte('created_at',since)
    ]);
    const failed=[products,networks,clicks,approved,pending,ads,tasks].find(x=>x.error);
    if(failed)throw failed.error;
    const published=(products.data||[]).filter(p=>p.is_published===true).length;
    const networkRows=networks.data||[];
    const enabledNetworks=networkRows.filter(n=>n.enabled===true&&n.status==='approved').length;
    const approvedUsd=(approved.data||[]).filter(x=>x.currency==='USD').reduce((sum,x)=>sum+Number(x.commission_amount||0),0);
    const adsEnabled=ads.data?.value?.enabled===true;
    const taskRows=tasks.data||[];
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
     'Priority: connect and verify at least one approved affiliate network, publish real products with verified tracking links, then build measurable organic traffic.',
     'No records or settings were changed by this report.'
    ].join('\n');
   }else if(agentId==='product-research'){
    agent='product-research';
    const cjSync=await syncJoinedCjDrafts(db);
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
     'CJ automatic sync: '+cjSync.status+'. Joined advertisers: '+Number(cjSync.joined_advertisers||0)+'. New products imported: '+Number(cjSync.imported||0)+'. Images saved: '+Number(cjSync.images_saved||0)+'. Auto-published: '+Number(cjSync.auto_published||0)+'. Skipped: '+Number(cjSync.skipped||0)+'.',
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
    status='completed';
    result=[
     'SEO CATALOG AUDIT — DATABASE CHECK ONLY',
     'Published products checked: '+published.length+'.',
     'Missing/short descriptions (<80 characters): '+missingDescription.length+'. Missing HTTPS images: '+missingImage.length+'. Missing HTTPS affiliate links: '+missingLink.length+'.',
     'Recommendations: write unique factual descriptions; use descriptive product titles; add valid HTTPS product images; publish only with real approved affiliate destinations.',
     'Sitemap, robots.txt and public page HTTP status are not re-fetched by this worker, so this is not a full technical SEO crawl.',
     'No metadata, product or site settings were changed.'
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
   const {error:finishError}=await db.from('ai_tasks').update({agent_name:agent,status,result,updated_at:new Date().toISOString()}).eq('id',task.id).eq('status','running');
   if(finishError)throw finishError;
   activeTaskId=null;
   if(status==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:result.slice(0,4000)});
   results.push({id:task.id,agent,status,result});
  }
  return NextResponse.json({ok:true,processed:results.length,results});
 }catch(e){
  if(activeDb&&activeTaskId){
   const safeMessage=String(e?.message||'Unexpected worker error.').slice(0,300);
   await activeDb.from('ai_tasks').update({status:'failed',result:'Worker failed: '+safeMessage,updated_at:new Date().toISOString()}).eq('id',activeTaskId).eq('status','running');
  }
  return NextResponse.json({error:e.message||'Worker failed.'},{status:500});
 }
}
