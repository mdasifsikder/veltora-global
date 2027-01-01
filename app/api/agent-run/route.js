import { NextResponse } from 'next/server';
import { decryptAffiliateCredentials, encryptAffiliateCredentials } from '../../../lib/server-affiliate-credentials';
import { cookies } from 'next/headers';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { adminCookieName, verifyAdminSession, adminDb, safeEqual, getAdminSessionSecurityMetadata } from '../../../lib/server-admin';
import { discoverCjAdvertiserProspects, listCjAdvertiserProspects } from '../../../lib/server-cj-prospects';
import { buildCjProspectSummary, isOfficialCjPublisherSignupUrl, buildCjPublisherSignupUrl } from '../../../lib/cj-prospect-report.cjs';
import optionalProviderTask from '../../../lib/optional-provider-task.cjs';
const { runOptionalProviderTask } = optionalProviderTask;
import { syncCjCommissions } from '../../../lib/server-cj-commissions';
import { verifyCjPromotionalProperty } from '../../../lib/cj-promotional-property.cjs';
import retryPolicy from '../../../lib/agent-retry-policy.cjs';
import agentReadinessReport from '../../../lib/agent-readiness-report.cjs';
const { buildAgentReadinessReport } = agentReadinessReport;
import agentSchedulePolicy from '../../../lib/agent-schedule-policy.cjs';
const { shouldAutoScheduleAgent, getAgentScheduleIntervalMinutes } = agentSchedulePolicy;
import agentEventCatalog from '../../../lib/agent-event-catalog.cjs';
const { AGENT_EVENTS, buildAgentEventCommand } = agentEventCatalog;
import paginatedFetch from '../../../lib/paginated-fetch.cjs';
const { fetchAllRows } = paginatedFetch;
import geminiRouting from '../../../lib/gemini-model.cjs';
import freeAiProviders from '../../../lib/free-ai-providers.cjs';
const { generateTextWithFreeFallback } = freeAiProviders;
import organicGrowthFallback from '../../../lib/organic-growth-fallback.cjs';
const { buildOrganicGrowthFallback } = organicGrowthFallback;
import trafficGrowthAgent from '../../../lib/traffic-growth-agent.cjs';
const { buildTrafficGrowthPlan, SPECIALIST_HANDOFFS } = trafficGrowthAgent;
const { canRetryTask, normalizeMaxAttempts, nextRetryAt, failureDisposition } = retryPolicy;
import agentRouting from '../../../lib/agent-routing.cjs';
import dynamicAgentRuntime from '../../../lib/dynamic-agent-runtime.cjs';
const { DYNAMIC_AGENT_PROFILES, getUncoveredDynamicProfiles, isDynamicAgentId, buildDynamicAgentMessages, buildDynamicAgentFallback } = dynamicAgentRuntime;
import { runCeoDelegationWorkflow } from '../../../lib/ceo-delegation-graph.mjs';
import googleReadOnlyAnalytics from '../../../lib/google-readonly-analytics.cjs';
const { getGoogleReadOnlyAnalytics } = googleReadOnlyAnalytics;
import openSeoSnapshot from '../../../lib/openseo-analytics-snapshot.cjs';
const { normalizeOpenSeoAnalyticsSnapshot } = openSeoSnapshot;
import marketAvailability from '../../../lib/market-availability.cjs';
const { isCurrentAvailableMarket } = marketAvailability;
import catalogIntegrity from '../../../lib/catalog-integrity-report.cjs';
const { classifyDuplicateTitleGroups } = catalogIntegrity;
import seoAudit from '../../../lib/seo-technical-audit.cjs';
import safeUrl from '../../../lib/safe-public-url.cjs';
import passiveSecurityAudit from '../../../lib/passive-security-audit.cjs';
const { runPassiveSecurityAudit } = passiveSecurityAudit;
import securityFindingHandoff from '../../../lib/security-finding-handoff.cjs';
const { buildSecurityReviewRequest } = securityFindingHandoff;
import catalogUpsert from '../../../lib/catalog-upsert.cjs';
import publicationGate from '../../../lib/product-publication-gate.cjs';
import publicationAgentHandoff from '../../../lib/product-publication-agent-handoff.cjs';
const { buildProductPublicationHandoffTasks } = publicationAgentHandoff;
import factualContentDraft from '../../../lib/factual-content-agent-draft.cjs';
const { buildFactualContentDraft } = factualContentDraft;
import productResearchTaskStatus from '../../../lib/product-research-task-status.cjs';
import cjApprovalDedupe from '../../../lib/cj-approval-dedupe.cjs';
const { buildCjApplicationCandidates } = cjApprovalDedupe;
const { isProductResearchTaskFailure } = productResearchTaskStatus;
import joinedAdvertiserPartner from '../../../lib/cj-joined-advertiser-partner.cjs';
import cjMarketEvidence from '../../../lib/cj-market-evidence.cjs';
import cjCatalogState from '../../../lib/cj-catalog-state.cjs';
import cjCatalogPolicy from '../../../lib/cj-catalog-policy.cjs';
import cjFeedSummary from '../../../lib/cj-feed-summary.cjs';
const { normalizeCjFeedSummary, mergeCjFeedProductRows, isValidCjFeedId } = cjFeedSummary;
const affiliateAudit = require('../../../lib/affiliate-audit.cjs');
import trendOpportunityCollector from '../../../lib/trend-opportunity-collector.cjs';
const { collectGoogleTrendsRss, buildTrendKey, matchTrendToJoinedProduct, DEFAULT_GEOGRAPHIES } = trendOpportunityCollector;
const { upsertAffiliateProductDraft } = catalogUpsert;
const { resolveVerifiedLinkTimestamp, hasCurrentMarketEvidence, hasApprovedAdvertiserProgram } = publicationGate;
const { buildJoinedAdvertiserPartnerRow } = joinedAdvertiserPartner;
const { isAcceptableHttpsUrl } = safeUrl;
const { runTechnicalSeoAudit } = seoAudit;
const { nextCatalogOffset, buildProviderCategoryPath, classifyCjProductPage } = cjCatalogState;

// Prefer the live Google connector; use a dated, explicitly labelled
// OpenSEO snapshot when the worker has no Google service account.
async function getAgentAnalytics(db) {
 const live=await getGoogleReadOnlyAnalytics();
 if(live.status==='connected'||live.status==='partial')return live;
 const {data,error}=await db.from('site_settings').select('value,updated_at').eq('key','openseo_analytics_snapshot').maybeSingle();
 if(error||!data?.value)return live;
 const snapshot=normalizeOpenSeoAnalyticsSnapshot(data.value,{
  siteUrl:process.env.NEXT_PUBLIC_SITE_URL||'https://veltora-global.vercel.app',
  ga4PropertyId:process.env.GA4_PROPERTY_ID||'',
  now:new Date(),
  maxAgeMs:48*60*60*1000
 });
 if(!snapshot)return live;
 return {...snapshot,liveApiStatus:live.status,liveApiMissing:live.missing||[],liveApiErrors:live.errors||[]};
}


async function collectAndPersistTrendOpportunities(db) {
 const collected=await collectGoogleTrendsRss({geographies:DEFAULT_GEOGRAPHIES});
 const [productResult,partnerResult,accountResult]=await Promise.all([
  db.from('products').select('id,title,category,partner_name,affiliate_network,network_product_id,network_advertiser_id,network_catalog_id,affiliate_url').limit(2000),
  db.from('affiliate_partners').select('name,network_account_id,active,program_status'),
  db.from('affiliate_network_accounts').select('id,network_key,status,enabled')
 ]);
 const failed=[productResult,partnerResult,accountResult].find(item=>item.error);
 if(failed)throw failed.error;
 const products=productResult.data||[],partners=partnerResult.data||[],accounts=accountResult.data||[];
 let matched=0,eligible=0,researchOnly=0,stored=0;
 const failures=[];
 for(const trend of collected.trends){
  const match=matchTrendToJoinedProduct(trend,products,partners,accounts);
  if(match)matched++;
  const evaluation=match?.evaluation||{status:'research_only',reasons:['No exact provider product/model phrase matched an existing CJ catalog item.'],may_publish:false};
  if(evaluation.status==='eligible_for_catalog_draft')eligible++;else researchOnly++;
  const row={
   trend_key:buildTrendKey(trend),trend_title:trend.title,signal_type:trend.signal_type,
   geography:trend.geography,observed_at:trend.observed_at,sources:trend.sources,
   network_key:match?.account?.network_key||null,
   network_advertiser_id:match?.product?.network_advertiser_id||null,
   network_catalog_id:match?.product?.network_catalog_id||null,
   network_product_id:match?.product?.network_product_id||null,
   advertiser_joined:Boolean(match?.partner),
   advertiser_active:Boolean(match?.partner&&match?.account?.enabled===true),
   product_id:match?.product?.id||null,product_title:match?.product?.title||null,
   category:match?.product?.category||null,affiliate_url:match?.product?.affiliate_url||null,
   evaluation_status:evaluation.status,evaluation_reasons:evaluation.reasons,
   may_publish:false,updated_at:new Date().toISOString()
  };
  const {error}=await db.from('trend_opportunities').upsert(row,{onConflict:'trend_key'});
  if(error)failures.push(String(error.message||'Trend row could not be saved.').slice(0,180));
  else stored++;
 }
 return {source:'Google Trends public Trending Now RSS',geographies_checked:collected.geographies_checked,
  trends_collected:collected.trends.length,rows_saved:stored,exact_product_matches:matched,
  eligible_for_quality_review:eligible,research_only:researchOnly,feed_errors:collected.errors,persistence_errors:failures};
}

export const runtime='nodejs';

async function authorized(req){
 const cookieStore=await cookies();
 const token=cookieStore.get(adminCookieName())?.value;
 if(await verifyAdminSession(token))return true;
 const auth=req.headers.get('authorization')||'';
 const secrets=[process.env.CRON_SECRET,process.env.SUPABASE_CRON_SECRET].filter(Boolean);
 return secrets.some(secret=>safeEqual(auth,`Bearer ${secret}`));
}

async function generateConfiguredAiDraft(systemPrompt,userPrompt,maxTokens=900){
 let providerError='';
 try{
  const free=await generateTextWithFreeFallback([
   {role:'system',content:systemPrompt},
   {role:'user',content:userPrompt}
  ],{maxTokens,timeoutMs:18000});
  if(free?.text)return {text:free.text,mode:'Free AI ('+free.provider+')'};
 }catch(error){providerError=String(error?.message||'Free AI provider unavailable.').slice(0,140);}
 const key=process.env.ALLOW_PAID_AI === 'true' ? process.env.GEMINI_API_KEY : '';
 if(key){
  try{
   const client=new GoogleGenerativeAI(key);
   const {result:response}=await geminiRouting.generateContentWithFallback(client,systemPrompt+'\\n\\n'+userPrompt);
   const generated=String(response.response.text()||'').trim().slice(0,7000);
   if(generated)return {text:generated,mode:'Gemini AI generated draft'};
  }catch(error){providerError=String(error?.message||'Gemini provider unavailable.').slice(0,140);}
 }
 return {text:null,mode:'Template fallback',reason:providerError||'No free AI provider credential is configured; paid AI is disabled.'};
}

async function buildMarketingDraft(products,clicks,googleReport={}){
 const safeProducts=products.slice(0,12).map(p=>({
  title:p.title,category:p.category||'General',description:String(p.description||'').slice(0,240),
  seller:p.partner_name||'Partner seller',
  market_eligibility:p.market_evidence_status==='verified'&&p.verified_market_count>0?('Current network API evidence confirms '+p.verified_market_count+' country/territory service-area codes: '+(p.verified_market_codes||[]).slice(0,16).join(', ')+(p.verified_market_count>16?', and '+(p.verified_market_count-16)+' more':'')+'. This is not a postal-code delivery or stock guarantee.'):p.market_evidence_status==='unavailable'?'Current country evidence could not be read in this run. Do not claim market eligibility.':'No current country-specific merchant evidence is available. Do not claim market eligibility.'
 }));
 const systemPrompt="You are Veltora Global's senior international affiliate growth strategist. Be specific, evidence-led and commercially practical. Never invent product facts, market eligibility, search volumes, prices, discounts, ratings, reviews, stock, shipping, commissions or sales. Distinguish observed data from hypotheses. Do not recommend paid tools, ads, or external publishing.";
 const userPrompt=`Create today's practical organic growth operating plan from these verified published products and measured outbound click count.
Required sections:
1) Executive diagnosis: what is known, what is not measurable, and the main current bottleneck.
2) Product-by-product search-intent clusters and 3–5 long-tail keyword ideas per product. Mark them as ideas, NOT measured search-volume data.
3) Page-level SEO actions: title, description, heading, FAQ and internal-link recommendations grounded in the product facts.
4) Editorial calendar: three useful article/comparison guide concepts, each with target intent, evidence needed and CTA.
5) Platform-specific organic creative drafts for Facebook, Instagram, TikTok/YouTube Shorts and Pinterest. Mark every item DRAFT — OWNER REVIEW; no fake testimonials or urgency.
6) A 7-day execution sequence with a measurable KPI for each day: qualified organic sessions, engaged sessions, outbound clicks and confirmed approved commissions. Never equate clicks with sales.
7) Country expansion research priorities. Product market availability is UNVERIFIED unless the supplied facts explicitly prove it; do not claim worldwide shipping.
8) List the exact missing inputs that prevent a stronger decision.
Veltora is an affiliate discovery site; the partner seller handles checkout and delivery.
Products: ${JSON.stringify(safeProducts)}
Tracked affiliate outbound clicks in the last 7 days: ${clicks}
Google Analytics and Search Console read-only evidence (status, channels, landing pages, queries, impressions and clicks): ${JSON.stringify({status:googleReport.status,ga4:googleReport.ga4,searchConsole:googleReport.searchConsole,errors:googleReport.errors})}
If Google metrics are unavailable, state that clearly and do not invent sessions, search volume or rankings.`;
 const draft=await generateConfiguredAiDraft(systemPrompt,userPrompt,1100);
 if(draft.text)return {text:draft.text,mode:draft.mode};
 return {text:makeFallback(products,clicks,googleReport)+'\n\n'+draft.reason,mode:draft.mode};
}

async function buildConsumerPsychologyDraft(products,clicks){
 const safeProducts=products.slice(0,12).map(p=>({
  title:p.title,category:p.category||'General',description:String(p.description||'').slice(0,240),
  seller:p.partner_name||'Partner seller',market_eligibility:'UNVERIFIED unless current merchant evidence exists'
 }));
 const systemPrompt="You are Veltora Global's ethical consumer-insight and platform creative strategist. Separate measured evidence from hypotheses. Never infer sensitive personal traits or exploit vulnerabilities. Never invent product claims, reviews, price, shipping, availability, scarcity or social proof. Never use fake scarcity, fake testimonials, deceptive urgency or fabricated social proof. Paid AI generation is disabled or not configured unless the owner explicitly enables it. Draft only; no publishing or spend.";
 const userPrompt=`Create a practical platform-by-platform buyer-journey and creative testing plan.
Include non-sensitive hypotheses around convenience, clarity, trust, value comparison and risk reduction; Facebook, Instagram, TikTok, YouTube Shorts, Pinterest and Google Search creative structures; sample hooks and low-pressure CTAs; affiliate disclosure placement; one-variable-at-a-time A/B tests; KPIs that distinguish visits, engaged sessions, outbound clicks and approved commissions; and country localization only after evidence.
Treat every audience motivation as a hypothesis, not a fact. No sensitive profiling, deceptive urgency, fake testimonials or paid promotion.
Products: ${JSON.stringify(safeProducts)}
Measured outbound affiliate clicks in last 7 days: ${clicks}`;
 const draft=await generateConfiguredAiDraft(systemPrompt,userPrompt,1100);
 if(draft.text)return {text:draft.text,mode:draft.mode};
 const fallback=[
  'CONSUMER PSYCHOLOGY & PLATFORM CREATIVE PLAN — OWNER REVIEW DRAFT',
  'Evidence: '+safeProducts.length+' published products supplied; '+clicks+' tracked outbound clicks in the last 7 days. No visitor-session or demographic evidence supplied.',
  'Observed facts and audience hypotheses must remain separate. Use non-sensitive hypotheses only: convenience, information clarity, trust, value comparison and risk reduction.',
  'BUYER JOURNEY: Need recognition → factual evaluation → seller/affiliate transparency → low-pressure seller-directed action.',
  'FACEBOOK: educational comparison post with verified facts, one limitation and affiliate disclosure.',
  'INSTAGRAM: visual carousel/Reel storyboard with clear product context, alt text and seller disclosure.',
  'TIKTOK / YOUTUBE SHORTS: 15–30 second factual demonstration or comparison; disclose unknowns and end with a low-pressure CTA.',
  'PINTEREST: descriptive search-intent pin title and useful vertical guide concept; no keyword stuffing.',
  'GOOGLE / SEO: answer informational and comparison intent with factual product pages, FAQs and internal links.',
  'TEST PLAN: change one creative variable at a time; measure qualified sessions, engaged sessions, outbound clicks and confirmed commissions.',
  'LOCALIZATION: no country availability or local price claim until merchant evidence is verified.',
  'PRODUCT INPUTS: '+JSON.stringify(safeProducts),
  'OUTPUT STATUS: DRAFT ONLY. No social publishing, personal profiling, messaging, paid campaigns or product changes.',
  draft.reason
 ].join('\\n\\n');
 return {text:fallback,mode:draft.mode};
}

function cjXmlValue(block,tag){
 const match=block.match(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','i'));
 if(!match)return '';
 return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
  .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&quot;/g,'"').replace(/&apos;/g,"'").trim();
}
async function fetchAllJoinedCjAdvertisers({pat,cid,maxPages=20,pageSize=100}){
 const advertisers=[],seen=new Set();let pagesFetched=0,reachedEnd=false;
 for(let page=1;page<=maxPages;page++){
  const lookupUrl=new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
  lookupUrl.searchParams.set('requestor-cid',String(cid));
  lookupUrl.searchParams.set('advertiser-ids','joined');
  lookupUrl.searchParams.set('records-per-page',String(pageSize));
  lookupUrl.searchParams.set('page-number',String(page));
  const response=await fetch(lookupUrl,{headers:{Authorization:'Bearer '+pat,Accept:'application/xml'},signal:AbortSignal.timeout(20000),cache:'no-store'});
  const xml=await response.text();
  if(!response.ok)throw new Error('CJ Advertiser Lookup returned HTTP '+response.status+' on page '+page+'.');
  const rows=[...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match=>{
   const block=match[1],cat=block.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1]||'';
   return {id:cjXmlValue(block,'advertiser-id'),name:cjXmlValue(block,'advertiser-name'),
    programUrl:cjXmlValue(block,'program-url'),
    relationship:cjXmlValue(block,'relationship-status').toLowerCase(),
    accountStatus:cjXmlValue(block,'account-status').toLowerCase(),
    category:buildProviderCategoryPath(cjXmlValue(cat,'parent'),cjXmlValue(cat,'child'))||'Other',
    epc:Number((cjXmlValue(block,'three-month-epc').match(/[-+]?(?:\d+\.?\d*|\.\d+)/)||[0])[0])||0};
  }).filter(a=>/^\d+$/.test(a.id)&&a.relationship==='joined'&&a.accountStatus==='active');
  pagesFetched++;
  for(const advertiser of rows){if(seen.has(advertiser.id))continue;seen.add(advertiser.id);advertisers.push(advertiser);}
  if([...xml.matchAll(/<advertiser>/gi)].length<pageSize){reachedEnd=true;break;}
 }
 return {advertisers,pagesFetched,truncated:!reachedEnd&&pagesFetched===maxPages};
}

async function fetchCjProductPages({pat,buildQuery,maxPages=5,pageSize=100,startOffset=1}){
 const all=[],seen=new Set();let totalCount=0,pages=0,recordsFetched=0,offset=Math.max(1,Math.floor(Number(startOffset)||1)),reachedEnd=false,countMismatch=false;
 for(let page=0;page<maxPages;page++){
  const response=await fetch('https://ads.api.cj.com/query',{
   method:'POST',
   headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},
   body:buildQuery(offset,pageSize),
   signal:AbortSignal.timeout(25000),cache:'no-store'
  });
  const payload=await response.json().catch(()=>({}));
  const result=payload?.data?.products;
  if(!response.ok||payload.errors?.length||!Array.isArray(result?.resultList)){
   const detail=(payload.errors||[]).map(x=>String(x.message||'')).filter(Boolean).join('; ').slice(0,220);
   return {ok:false,error:'CJ product search failed'+(detail?': '+detail: ' (HTTP '+response.status+').'),products:[],totalCount,pages,recordsFetched,countMismatch};
  }
  const rows=result.resultList;
  totalCount=Math.max(totalCount,Number(result.totalCount||0));
  pages++;
  recordsFetched+=rows.length;
  for(const row of rows){
   const key=[row.advertiserId,row.id].map(x=>String(x||'')).join(':');
   if(!row.id||seen.has(key))continue;
   seen.add(key);all.push(row);
  }
  const pageStatus=classifyCjProductPage({offset,rowsReturned:rows.length,totalCount,pageSize});
  if(pageStatus.countMismatch){countMismatch=true;break;}
  if(pageStatus.reachedEnd){reachedEnd=true;break;}
  // Advance by actual provider rows; an empty page before totalCount is reported as a gap above.
  offset+=rows.length;
 }
 const truncated=!reachedEnd&&!countMismatch&&pages===maxPages;
 const paginationComplete=reachedEnd&&!countMismatch;
 const nextOffset=Math.max(1,Math.floor(Number(startOffset)||1))+recordsFetched;
 return {ok:true,products:all,totalCount,pages,recordsFetched,truncated,countMismatch,pagination_complete:paginationComplete,nextOffset:truncated?nextOffset:1};
}


const {
 normalizeCountryCodes, extractCountryMatchedProducts, extractServiceableAreaCodes, hasServiceableArea,
 buildCountryEvidenceRow, buildUnknownCountryEvidenceRow, upsertMarketEvidenceBatches
}=cjMarketEvidence;

async function syncJoinedAdvertiserPartners(db,{account,advertisers}) {
 let created=0,updated=0,skipped=0;
 for(const advertiser of advertisers||[]){
  const {data:existingProducts,error:productError}=await db.from('products')
   .select('merchant_url,supplier_url').eq('partner_name',advertiser.name)
   .eq('affiliate_network','CJ Affiliate').limit(1).maybeSingle();
  if(productError)throw productError;
  const partner=buildJoinedAdvertiserPartnerRow(
   advertiser,account?.id,existingProducts?.merchant_url||existingProducts?.supplier_url||''
  );
  if(!partner){skipped++;continue;}
  const {data:existingRows,error:partnerReadError}=await db.from('affiliate_partners')
   .select('id').eq('network_account_id',account.id).eq('name',advertiser.name).limit(2);
  if(partnerReadError)throw partnerReadError;
  if((existingRows||[]).length>1)throw new Error('Duplicate advertiser partner rows found for '+advertiser.name+'; approval sync stopped safely.');
  if(existingRows?.length){
   const {error:updateError}=await db.from('affiliate_partners').update(partner).eq('id',existingRows[0].id);
   if(updateError)throw updateError;
   updated++;
  }else{
   const {error:insertError}=await db.from('affiliate_partners').insert(partner);
   if(insertError)throw insertError;
   created++;
  }
 }
 return {created,updated,skipped};
}

async function syncCjCountryMarketEvidence(db,{pat,cid,now=new Date()}){
 const countries=normalizeCountryCodes(process.env.CJ_MARKET_COUNTRIES);
 if(!countries.length)return {status:'not_configured',countries:[],verified:0,unknown:0,errors:0,requests:0,message:'CJ_MARKET_COUNTRIES is empty or invalid; no country evidence was changed.'};
 const {data:products,error}=await db.from('products')
  .select('id,network_product_id,network_advertiser_id,merchant_url,supplier_url')
  .eq('affiliate_network','CJ Affiliate').limit(2000);
 if(error)throw error;
 const rows=(products||[]).filter(p=>String(p.network_product_id||'').trim()&&/^\d+$/.test(String(p.network_advertiser_id||'')));
 if(!rows.length)return {status:'no_products',countries,verified:0,unknown:0,errors:0,requests:0,message:'No CJ product rows with provider product and advertiser IDs were available for country verification.'};
 const groups=new Map();
 for(const product of rows){
  const key=String(product.network_advertiser_id);
  const list=groups.get(key)||[];list.push(product);groups.set(key,list);
 }

 // CJ's unfiltered Product Feed response includes serviceableAreas on each
 // exact product row. Reuse that provider field instead of issuing 249
 // serviceableAreas-filtered searches that have returned zero matches in
 // production despite 40/50 product IDs resolving successfully.
 const providerProducts=[];
 const successfullyChecked=new Set();
 let errors=0,requests=0;
 const groupDiagnostics=[];
 for(const [advertiserId,group] of groups){
  for(let index=0;index<group.length;index+=50){
   const batch=group.slice(index,index+50);
   const ids=batch.map(p=>String(p.network_product_id));
   const productIdList=ids.map(value=>JSON.stringify(value)).join(', ');
   const query='{ products: shoppingProducts(companyId: '+JSON.stringify(String(cid))
    +', partnerIds: ['+JSON.stringify(String(advertiserId))+']'
    +', productIds: ['+productIdList+'], limit: '+batch.length
    +') { totalCount count resultList { id advertiserId title serviceableAreas targetCountry advertiserCountry price { amount currency } } } }';
   const result=await fetchCjProductPages({pat,maxPages:1,pageSize:batch.length,buildQuery:()=>query});
   requests++;
   if(!result.ok){errors++;groupDiagnostics.push({advertiser_id:advertiserId,checked:ids.length,status:'error'});continue;}
   for(const id of ids)successfullyChecked.add(advertiserId+':'+id);
   const matched=extractCountryMatchedProducts(
    {data:{products:{resultList:result.products||[]}}},
    {advertiserId,productIds:ids}
   );
   providerProducts.push(...matched);
   groupDiagnostics.push({advertiser_id:advertiserId,checked:ids.length,returned:(result.products||[]).length,matched:matched.length,status:'completed'});
  }
 }

 const productByNetworkKey=new Map(rows.map(product=>[
  String(product.network_advertiser_id)+':'+String(product.network_product_id),product
 ]));
 const providerByKey=new Map(providerProducts.map(item=>[
  String(item.advertiserId)+':'+String(item.id),item
 ]));
 let verified=0,unknown=0;
 const countryResults=[];
 const evidenceRowsToWrite=[];
 const unknownRowsToWrite=[];
 for(const countryCode of countries){
  const confirmed=new Set();
  const evidenceRows=[];
  for(const [key,providerProduct] of providerByKey){
   if(!hasServiceableArea(providerProduct.serviceableAreas,countryCode))continue;
   const product=productByNetworkKey.get(key);
   if(!product)continue;
   const evidence=buildCountryEvidenceRow({product,countryProduct:providerProduct,countryCode,now});
   if(!evidence)continue;
   evidenceRows.push(evidence);
   confirmed.add(key);
  }
  if(evidenceRows.length){
   evidenceRowsToWrite.push(...evidenceRows);
   verified+=evidenceRows.length;
  }
  const unknownRows=[];
  for(const product of rows){
   const networkId=String(product.network_product_id);
   const networkKey=String(product.network_advertiser_id)+':'+networkId;
   if(!successfullyChecked.has(networkKey)||confirmed.has(networkKey))continue;
   unknownRows.push(buildUnknownCountryEvidenceRow({
    productId:product.id,countryCode,now,
    reason:providerByKey.has(String(product.network_advertiser_id)+':'+networkId)
     ? 'CJ returned this exact product, but its serviceableAreas field did not include '+countryCode+'. Availability is unconfirmed; the product remains unpublished for this market.'
     : 'CJ did not return this exact product ID in the unfiltered joined-advertiser product feed. Availability is unconfirmed; the product remains unpublished for this market.'
   }));
  }
  if(unknownRows.length){
   unknownRowsToWrite.push(...unknownRows);
   unknown+=unknownRows.length;
  }
  countryResults.push({country:countryCode,verified:confirmed.size,checked:successfullyChecked.size});
 }
 const evidenceWrite=await upsertMarketEvidenceBatches(db,[...evidenceRowsToWrite,...unknownRowsToWrite],500);
 const areaValues=providerProducts.map(row=>String(row.serviceableAreas||'').trim()).filter(Boolean);
 const areaCountries=[...new Set(areaValues.flatMap(value=>extractServiceableAreaCodes(value)))].sort();
 const unfilteredControl={
  status:errors?'partial':'completed',
  checked:successfullyChecked.size,
  returned:providerProducts.length,
  matched:providerProducts.length,
  serviceable_areas_present:areaValues.length,
  serviceable_area_country_codes:areaCountries,
  group_diagnostics:groupDiagnostics
 };
 return {
  status:errors?'partial':'completed',countries,verified,unknown,errors,requests,
  unfiltered_control:unfilteredControl,country_results:countryResults,evidence_write:evidenceWrite,
  message:'CJ exact product responses were matched to joined advertisers and each product serviceableAreas field. Positive evidence means the provider lists the advertiser as serving that country; it does not guarantee postal-code delivery, item-level stock, shipping cost or delivery time. Stock remains unknown.'
};
}
async function fetchCjFeedSummary({pat,cid,partnerIds}){
 const query='{ allFeeds: productFeeds(companyId: '+JSON.stringify(String(cid))+', partnerIds: ['+partnerIds+']) { totalCount count resultList { adId feedName advertiserId advertiserName productCount advertiserCountry lastUpdated currency language sourceFeedType } } shoppingFeeds: shoppingProductFeeds(companyId: '+JSON.stringify(String(cid))+', partnerIds: ['+partnerIds+']) { totalCount count resultList { adId feedName advertiserId advertiserName productCount advertiserCountry lastUpdated currency language sourceFeedType } } }';
 try{
  const response=await fetch('https://ads.api.cj.com/query',{
   method:'POST',headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},
   body:query,signal:AbortSignal.timeout(20000),cache:'no-store'
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok||payload.errors?.length||!payload.data?.allFeeds||!payload.data?.shoppingFeeds){
   const detail=(payload.errors||[]).map(item=>String(item.message||'')).filter(Boolean).join('; ').slice(0,180);
   return {status:'unavailable',message:'CJ feed summary unavailable'+(detail?': '+detail:' (HTTP '+response.status+').')};
  }
  return {...normalizeCjFeedSummary(payload,{nowMs:Date.now(),staleAfterMs:30*24*60*60*1000}),message:'CJ feed summary reconciled against joined advertiser IDs.'};
 }catch(error){
  return {status:'unavailable',message:String(error?.message||'CJ feed summary request failed.').slice(0,180)};
 }
}


async function fetchCjShoppingFeedSubscriptions({pat,cid,pid,feeds=[]}){
 const feedRows=[],diagnostics=[];
 for(const feed of Array.isArray(feeds)?feeds:[]){
  const adId=String(feed?.ad_id||'').trim();
  if(!isValidCjFeedId(adId)){diagnostics.push({ad_id:adId,status:'invalid_feed_id',expected:Number(feed?.product_count||0),returned:0});continue;}
  try{
   const query='subscription { shoppingProductCatalog(companyId: '+JSON.stringify(String(cid))+', adId: '+JSON.stringify(adId)+') { adId advertiserId catalogId id title description price { amount currency } linkCode(pid: '+JSON.stringify(String(pid))+') { clickUrl } imageLink } }';
   const response=await fetch('https://ads.api.cj.com/query',{
    method:'POST',
    headers:{Authorization:'Bearer '+pat,'Content-Type':'application/graphql',Accept:'application/json'},
    body:query,signal:AbortSignal.timeout(60000),cache:'no-store'
   });
   const payload=await response.json().catch(()=>({}));
   const rows=payload?.data?.shoppingProductCatalog;
   if(!response.ok||payload.errors?.length||!Array.isArray(rows)){
    const detail=(payload.errors||[]).map(item=>String(item.message||'')).filter(Boolean).join('; ').slice(0,220);
    diagnostics.push({ad_id:adId,feed_name:String(feed.feed_name||''),status:'error',expected:Number(feed.product_count||0),returned:0,error:detail||'CJ feed subscription returned no product array (HTTP '+response.status+').'});
    continue;
   }
   const expected=Math.max(0,Number(feed.product_count)||0);
   const status=rows.length===expected?'complete':'count_mismatch';
   diagnostics.push({ad_id:adId,feed_name:String(feed.feed_name||''),language:String(feed.language||''),status,expected,returned:rows.length});
   // Only accept a feed snapshot when its complete product count matches
   // CJ's summary. Partial or stale snapshots are diagnostics, not catalog input.
   if(status==='complete'){
    for(const row of rows){
     feedRows.push({
      ...row,
      advertiserId:String(row?.advertiserId||feed.advertiser_id||''),
      sourceFeedAdId:adId,
      sourceFeedName:String(feed.feed_name||''),
      sourceFeedLanguage:String(feed.language||''),
      sourceFeedCurrency:String(feed.currency||''),
      sourceFeedLastUpdated:String(feed.last_updated||'')
     });
    }
   }
  }catch(error){
   diagnostics.push({ad_id:adId,feed_name:String(feed.feed_name||''),status:'error',expected:Number(feed.product_count||0),returned:0,error:String(error?.message||'CJ feed subscription failed.').slice(0,220)});
  }
 }
 const products=mergeCjFeedProductRows(feedRows);
 const expectedTotal=(Array.isArray(feeds)?feeds:[]).reduce((sum,feed)=>sum+Math.max(0,Number(feed?.product_count)||0),0);
 const complete=feeds.length>0&&diagnostics.length===feeds.length&&diagnostics.every(item=>item.status==='complete');
 return {ok:feedRows.length>0,complete,count_mismatch:!complete,products,totalCount:expectedTotal,feedRowsReturned:feedRows.length,pages:diagnostics.length,diagnostics};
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
 if(!saved?.encrypted_payload)
  return {status:'not_connected',message:'No encrypted CJ credentials are saved in the secure vault.'};
 const credentials=await decryptAffiliateCredentials(saved.encrypted_payload, db);
 const pat=String(credentials.api_token||'').trim();
 const cid=String(credentials.company_id||'').trim();
 const pid=String(credentials.promotional_property_id||'').trim();
 if(!pat||!/^\d+$/.test(cid)||!/^\d+$/.test(pid))
  return {status:'invalid_credentials',message:'CJ PAT, CID or PID is missing or invalid.'};
 const propertyCheck=await verifyCjPromotionalProperty({publisherId:cid,propertyId:pid,token:pat});
 if(!propertyCheck.ok){
  const failedAt=new Date().toISOString();
  await db.from('affiliate_network_credentials').update({
   connection_status:'error',last_tested_at:failedAt,last_error:String(propertyCheck.message||'CJ verification failed.').slice(0,240),updated_at:failedAt
  }).eq('network_account_id',account.id);
  return {status:propertyCheck.status,joined_advertisers:0,imported:0,skipped:0,active_properties:propertyCheck.active_properties||[],message:propertyCheck.message};
 }
 if(propertyCheck.auto_corrected&&propertyCheck.property?.id){
  const corrected={...credentials,promotional_property_id:propertyCheck.property.id};
  const encrypted=await encryptAffiliateCredentials(corrected,db);
  const {error:credentialUpdateError}=await db.from('affiliate_network_credentials').update({encrypted_payload:encrypted,updated_at:new Date().toISOString()}).eq('network_account_id',account.id);
  if(credentialUpdateError)throw new Error('CJ confirmed Veltora website PID but encrypted credential correction failed.');
 }
 const effectivePid=String(propertyCheck.property.id);
 const verifiedAt=new Date().toISOString();
 const {error:verifiedStatusError}=await db.from('affiliate_network_credentials').update({
  connection_status:'connected',last_tested_at:verifiedAt,last_error:'',updated_at:verifiedAt
 }).eq('network_account_id',account.id);
 if(verifiedStatusError)throw new Error('CJ API verified the publisher property, but Veltora could not save the connected status.');
 const promotionalPropertySummary={id:String(propertyCheck.property.id),name:String(propertyCheck.property.name||''),website_url:String(propertyCheck.property.website_url||'')};
 let advertisers=[];
 let productResult=null;
 try{
  const lookupResult=await fetchAllJoinedCjAdvertisers({pat,cid});
  advertisers=lookupResult.advertisers;
  if(lookupResult.truncated)throw new Error('CJ advertiser lookup exceeded the safe pagination cap; import paused rather than silently omitting joined programmes.');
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
 if(!advertisers.length)return {
  status:'no_joined_advertisers',joined_advertisers:0,imported:0,skipped:0,
  message:'CJ Advertiser Lookup completed successfully and reported no joined, active advertiser programmes. No products were imported.'
 };
 const selected=advertisers.sort((a,b)=>b.epc-a.epc).slice(0,100);
 const partnerProgramSync=await syncJoinedAdvertiserPartners(db,{account,advertisers:selected});
 const catalogAdvertisers=[...selected].sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 const partnerIds=catalogAdvertisers.map(a=>'"'+a.id+'"').join(', ');
 const feedSummary=await fetchCjFeedSummary({pat,cid,partnerIds});
 const feedFreshness=cjCatalogPolicy.assessFeedFreshness(feedSummary);
 if(feedFreshness.pauseIngestion){
  let marketEvidence={status:'not_run',countries:[],verified:0,unknown:0,errors:0,message:'Market evidence was not refreshed.'};
  try{marketEvidence=await syncCjCountryMarketEvidence(db,{pat,cid,now:new Date()});}
  catch(error){marketEvidence={status:'error',countries:[],verified:0,unknown:0,errors:1,message:String(error?.message||'CJ country evidence sync failed.').slice(0,240)};}
  return {
   status:'stale_feed_paused',joined_advertisers:advertisers.length,advertisers_checked:selected.length,
   partner_program_sync:partnerProgramSync,promotional_property:promotionalPropertySummary,
   feed_summary:feedSummary,feed_freshness:feedFreshness,market_evidence:marketEvidence,
   imported:0,refreshed:0,skipped:0,images_saved:0,published:0,drafts:0,
   message:'CJ catalog ingestion paused safely: one or more joined Shopping feeds are stale or have unknown update time. No stale subscription rows were imported or used to refresh product facts. Existing product records were preserved; country service-area evidence was checked separately. Latest feed timestamps: '+JSON.stringify(feedFreshness.feeds)+'.'
  };
 }
 const catalogSignature=[cid,effectivePid,...catalogAdvertisers.map(a=>a.id)].join('|');
 const {data:catalogCursorRow,error:catalogCursorError}=await db.from('site_settings').select('value').eq('key','cj_catalog_sync_state').maybeSingle();
 if(catalogCursorError)throw catalogCursorError;
 const savedCatalogCursor=catalogCursorRow?.value&&typeof catalogCursorRow.value==='object'?catalogCursorRow.value:{};
 const startOffset=savedCatalogCursor.signature===catalogSignature?Math.max(1,Math.floor(Number(savedCatalogCursor.next_offset)||1)):1;
if(!productResult){
  const freshShoppingFeeds=feedFreshness.fresh_feeds||[];
  const excludedShoppingFeeds=(Number(feedFreshness.stale_feed_count||0)+Number(feedFreshness.unknown_feed_count||0))>0;
  const feedSubscriptions=await fetchCjShoppingFeedSubscriptions({pat,cid,pid:effectivePid,feeds:freshShoppingFeeds});
  let productQueryMode='joined_shopping_products';
  let selectedPageResult=null;
  if(feedSubscriptions.complete){
   selectedPageResult={
    ok:true,products:feedSubscriptions.products,totalCount:feedSubscriptions.totalCount,
    pages:feedSubscriptions.pages,recordsFetched:feedSubscriptions.feedRowsReturned,
    truncated:false,countMismatch:false,pagination_complete:true
   };
   productQueryMode='joined_fresh_feed_subscriptions';
  }else if(excludedShoppingFeeds){
   // Never fall back to company-wide Product Search while stale/unknown feeds
   // exist: that query can mix their products with current feeds. Only use
   // complete feed subscriptions from the independently fresh feed set.
   selectedPageResult={
    ok:true,products:feedSubscriptions.products,totalCount:feedSubscriptions.totalCount,
    pages:feedSubscriptions.pages,recordsFetched:feedSubscriptions.feedRowsReturned,
    truncated:false,countMismatch:true,pagination_complete:false
   };
   productQueryMode='joined_fresh_feed_subscriptions_partial';
  }else{
   // Product Search fallback is safe only when every joined Shopping feed is current.
   const shoppingPages=await fetchCjProductPages({pat,startOffset,buildQuery:(offset,limit)=>'{ products: shoppingProducts(companyId: "'+cid+'", partnerIds: ['+partnerIds+'], offset: '+offset+', limit: '+limit+') { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+effectivePid+'") { clickUrl } imageLink } } }'});
   selectedPageResult=shoppingPages;
   if(!shoppingPages.ok){
    const genericPages=await fetchCjProductPages({pat,startOffset,buildQuery:(offset,limit)=>'{ products: products(companyId: "'+cid+'", partnerIds: ['+partnerIds+'], offset: '+offset+', limit: '+limit+') { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+effectivePid+'") { clickUrl } ... on Shopping { imageLink } } } }'});
    selectedPageResult=genericPages;productQueryMode='joined_products_fallback';
   }
   if(!selectedPageResult.ok)
    throw new Error('CJ Product Feed API could not return joined advertiser products through Shopping search or feed subscription. '+String(selectedPageResult.error||''));
   const mergedProducts=mergeCjFeedProductRows([...(feedSubscriptions.products||[]),...(selectedPageResult.products||[])]);
   selectedPageResult={
    ...selectedPageResult,
    products:mergedProducts,
    totalCount:Math.max(Number(selectedPageResult.totalCount||0),Number(feedSubscriptions.totalCount||0)),
    recordsFetched:Number(selectedPageResult.recordsFetched||0)+Number(feedSubscriptions.feedRowsReturned||0),
    countMismatch:selectedPageResult.countMismatch===true||feedSubscriptions.count_mismatch===true,
    pagination_complete:selectedPageResult.pagination_complete===true&&feedSubscriptions.complete===true,
    pages:Number(selectedPageResult.pages||0)+Number(feedSubscriptions.pages||0)
   };
   productQueryMode=feedSubscriptions.feedRowsReturned>0?'joined_feed_subscriptions_plus_product_search':productQueryMode;
  }
  productResult={
   totalCount:selectedPageResult.totalCount,count:selectedPageResult.products.length,resultList:selectedPageResult.products,
   pages_fetched:selectedPageResult.pages,records_fetched:selectedPageResult.recordsFetched,truncated:selectedPageResult.truncated,
   pagination_gap:selectedPageResult.countMismatch===true,pagination_complete:selectedPageResult.pagination_complete===true,
   feed_subscription_diagnostics:feedSubscriptions.diagnostics,feed_rows_returned:feedSubscriptions.feedRowsReturned
  };
  if(productResult.resultList.length>0&&productResult.resultList.every(p=>!String(p?.linkCode?.clickUrl||'').trim())){
   const fallbackPages=await fetchCjProductPages({pat,startOffset,buildQuery:(offset,limit)=>'{ products: shoppingProducts(companyId: "'+cid+'", offset: '+offset+', limit: '+limit+') { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+effectivePid+'") { clickUrl } imageLink } } }'});
   if(fallbackPages.ok){
    const joinedIds=new Set(selected.map(a=>a.id));
    const joinedFallback=fallbackPages.products.filter(p=>joinedIds.has(String(p.advertiserId||'')));
    if(joinedFallback.some(p=>String(p?.linkCode?.clickUrl||'').trim())){
     productResult={...productResult,totalCount:fallbackPages.totalCount,count:mergeCjFeedProductRows([...(productResult.resultList||[]),...joinedFallback]).length,resultList:mergeCjFeedProductRows([...(productResult.resultList||[]),...joinedFallback]),pages_fetched:fallbackPages.pages,truncated:fallbackPages.truncated,pagination_gap:productResult.pagination_gap||fallbackPages.countMismatch===true,pagination_complete:productResult.pagination_complete&&fallbackPages.pagination_complete===true};
     productQueryMode='company_id_fallback_with_joined_filter';
    }
   }
  }
  productResult.query_mode=productQueryMode;
 }
 const byId=new Map(selected.map(a=>[a.id,a]));
 let imported=0,skipped=0,imagesSaved=0,refreshed=0;const skipReasons={advertiser_not_in_selected_joined_active:0,missing_product_id:0,missing_title:0,invalid_tracking_url:0,invalid_price:0,duplicate_product:0};const linkDiagnostics={link_code_null:0,click_url_missing:0,non_https_click_url:0,https_click_url:0};
 for(const product of productResult.resultList){
  const advertiser=byId.get(String(product.advertiserId||''));
  const linkCode=product?.linkCode;
   const clickUrl=String(linkCode?.clickUrl||'').trim();
  const imageCandidate=String(product?.imageLink||'');
  let imageUrl='';if(isAcceptableHttpsUrl(imageCandidate))imageUrl=imageCandidate;
  const description=String(product.description||'').trim();
  const price=Number(product?.price?.amount);
  let valid=isAcceptableHttpsUrl(clickUrl);
   if(linkCode==null)linkDiagnostics.link_code_null++;else if(!clickUrl)linkDiagnostics.click_url_missing++;else if(valid)linkDiagnostics.https_click_url++;else linkDiagnostics.non_https_click_url++;
  if(!advertiser){skipReasons.advertiser_not_in_selected_joined_active++;skipped++;continue;}
  if(!product.id){skipReasons.missing_product_id++;skipped++;continue;}
  if(!String(product.title||'').trim()){skipReasons.missing_title++;skipped++;continue;}
  if(!valid){skipReasons.invalid_tracking_url++;skipped++;continue;}
  if(!Number.isFinite(price)||price<=0){skipReasons.invalid_price++;skipped++;continue;}
  let merchantUrl='';
  try{const decoded=new URL(clickUrl).searchParams.get('url')||'';if(isAcceptableHttpsUrl(decoded))merchantUrl=decoded;}catch{}
  const item={
   title:String(product.title).trim().slice(0,500),
   description,
   category:buildProviderCategoryPath(advertiser.category,'')||'Other',
   supplier_price:price,selling_price:price,image_url:imageUrl,
   supplier_url:merchantUrl,affiliate_link:clickUrl,affiliate_url:clickUrl,
   partner_name:advertiser.name,merchant_url:merchantUrl,affiliate_network:'CJ Affiliate',
   commission_rate:null,commission_type:'unknown',mode:'affiliate',is_published:false,
      // CJ generated this exact PID tracking URL in its authenticated Product Feed API response.
   // Record provider confirmation; never self-click the URL to manufacture a verification event.
   link_verified_at:new Date().toISOString(),
   network_product_id:String(product.id),network_advertiser_id:String(product.advertiserId),
   network_catalog_id:String(product.catalogId||''),currency:String(product.price.currency||'USD').toUpperCase(),
   disclosure:'As an affiliate, Veltora Global may earn a commission from qualifying purchases.'
  };
  const write=await upsertAffiliateProductDraft(db,item);
  if(write.inserted){imported++;if(item.image_url)imagesSaved++;}
  else{refreshed++;skipped++;if(write.updated)skipReasons.duplicate_product++;}
 }
 const nextOffset=nextCatalogOffset({startOffset,pagesFetched:Number(productResult.pages_fetched||0),recordsFetched:Number(productResult.records_fetched||productResult.resultList.length||0),pageSize:100,totalCount:Number(productResult.totalCount||0),truncated:productResult.truncated===true});
 const catalogCursorValue={signature:catalogSignature,next_offset:nextOffset,last_start_offset:startOffset,last_total_count:Number(productResult.totalCount||0),last_pages_fetched:Number(productResult.pages_fetched||0),last_products_returned:productResult.resultList.length,last_imported:imported,last_refreshed:refreshed,last_run_at:new Date().toISOString()};
 const {error:catalogCursorWriteError}=await db.from('site_settings').upsert({key:'cj_catalog_sync_state',value:catalogCursorValue},{onConflict:'key'});
 if(catalogCursorWriteError)throw catalogCursorWriteError;
 let marketEvidence={status:'not_run',countries:[],verified:0,unknown:0,errors:0,message:'Country evidence sync was not run.'};
 try{marketEvidence=await syncCjCountryMarketEvidence(db,{pat,cid,now:new Date()});}
 catch(error){marketEvidence={status:'error',countries:[],verified:0,unknown:0,errors:1,message:String(error?.message||'CJ country evidence sync failed.').slice(0,240)};}
 return {status:imported>0?'synced':(refreshed>0?'refreshed':'no_valid_products_imported'),joined_advertisers:advertisers.length,advertisers_checked:selected.length,partner_program_sync:partnerProgramSync,market_evidence:marketEvidence,
   promotional_property:promotionalPropertySummary,advertiser_samples:selected.map(a=>({id:a.id,name:a.name,category:a.category,three_month_epc:a.epc})),product_query_mode:productResult.query_mode||'joined_partner_filter',
   feed_summary:feedSummary,
    feed_subscription_diagnostics:productResult.feed_subscription_diagnostics||[],feed_rows_returned:Number(productResult.feed_rows_returned||0),
   tracking_link_diagnostics:linkDiagnostics,
   sample_tracking_link_states:productResult.resultList.slice(0,5).map(p=>({advertiser_id:String(p.advertiserId||''),title:String(p.title||'').slice(0,100),link_code_returned:p?.linkCode!=null,click_url_present:Boolean(String(p?.linkCode?.clickUrl||'').trim())})),
  products_returned:productResult.resultList.length,total_products_reported:Number(productResult.totalCount||productResult.resultList.length),pages_fetched:Number(productResult.pages_fetched||1),pagination_truncated:productResult.truncated===true,pagination_offset_start:startOffset,pagination_next_offset:nextOffset,pagination_gap:productResult.pagination_gap===true,pagination_cycle_complete:productResult.pagination_complete===true,imported,refreshed,skipped,skip_reasons:skipReasons,
  image_ready:productResult.resultList.filter(p=>isAcceptableHttpsUrl(String(p?.imageLink||''))).length,
  published:0,drafts:imported,images_saved:imagesSaved,
  message:imported>0||refreshed>0
   ? 'CJ catalog sync completed: '+imported+' new draft(s) inserted and '+refreshed+' existing product record(s) refreshed across '+Number(productResult.pages_fetched||1)+' page(s). '+(productResult.truncated?'The safe per-run page cap was reached; additional records remain for the next scheduled sync. ':'')+skipped+' candidate(s) were already present or skipped; exact skip reasons are included. Feed reconciliation: '+feedSummary.status+'; feed freshness: '+String(feedSummary.freshness_status||'unknown')+'; stale shopping feeds: '+JSON.stringify(feedSummary.stale_feeds||[])+'; all joined-feed product count '+Number(feedSummary.all?.product_count||0)+', shopping-feed product count '+Number(feedSummary.shopping?.product_count||0)+', non-shopping feed count '+Number(feedSummary.non_shopping_product_count||0)+'. '+String(feedSummary.message||'')+' Joined feed details: '+JSON.stringify(feedSummary.all?.feeds||[]) +'. Shopping feed details: '+JSON.stringify(feedSummary.shopping?.feeds||[]) +'. Feed subscription diagnostics: '+JSON.stringify(productResult.feed_subscription_diagnostics||[]) +'. Feed rows received: '+Number(productResult.feed_rows_returned||0)+'. Product pagination status: '+(productResult.pagination_gap?'INCOMPLETE — CJ returned an empty page before the reported totalCount; feed subscription or per-feed investigation is required.':(productResult.pagination_complete?'complete':'page cap reached or status unknown'))+'. Provider-issued tracking URLs were refreshed with their source verification timestamp; existing publication state was preserved and new products remain unpublished.'
   : 'IMPORT BLOCKED: CJ returned '+productResult.resultList.length+' candidate(s), but none passed validation. Exact skip reasons are included. No products were published.'};
}

async function attachCurrentMarketEvidence(db, products) {
 const now=Date.now();
 return Promise.all((products||[]).map(async product=>{
  const {data,error}=await db.from('product_market_availability')
   .select('country_code,availability_status,currency,merchant_destination_url,evidence_url,evidence_type,verified_at,expires_at,checkout_embed_enabled,checkout_url')
   .eq('product_id',product.id).eq('availability_status','available').limit(300);
  if(error)return {...product,market_evidence_status:'unavailable',verified_market_codes:[],verified_market_count:0};
  const verified=(data||[]).filter(row=>isCurrentAvailableMarket(row,now));
  return {...product,market_evidence_status:'verified',verified_market_codes:verified.map(row=>row.country_code).sort(),verified_market_count:verified.length};
 }));
}

function makeFallback(products,clicks,googleReport={}){
 return buildOrganicGrowthFallback(products,clicks,googleReport);
}

export async function GET(){
 return NextResponse.json(
  { error: 'Method not allowed. Use the authenticated POST worker endpoint.' },
  { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store, private, max-age=0' } }
 );
}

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
  const {data:agentSettings,error:settingsError}=await db.from('agent_settings').select('id,display_name,enabled,integration_status,description,capabilities');
  if(settingsError)throw settingsError;
  const settings=new Map((agentSettings||[]).map(agent=>[agent.id,agent]));
  // Recurring queue: only agents with a genuine recurring responsibility are auto-enqueued.
  // On-demand specialists are activated by CEO delegation or an Admin-created task.
  // The worker only executes capabilities implemented below; external account actions remain gated.
  const dailyJobs=AGENT_EVENTS;
  for(const job of dailyJobs){
   if(!shouldAutoScheduleAgent(job))continue;
   const control=settings.get(job.id);
   if(!control?.enabled||control.integration_status!=='ready')continue;
   const intervalMinutes=getAgentScheduleIntervalMinutes(job);
   const jobCutoff=new Date(Date.now()-intervalMinutes*60*1000).toISOString();
   const {data:recent,error:recentError}=await db.from('ai_tasks')
    .select('id').eq('agent_name',job.id).in('status',['queued','running','completed','failed','needs_approval']).gte('created_at',jobCutoff).limit(1);
   if(recentError)throw recentError;
   if(recent?.length)continue;
   const {error:insertError}=await db.from('ai_tasks').insert({
    title:job.title,command:buildAgentEventCommand(job)+'\n\nOriginal task: '+String(job.command||''),agent_name:job.id,status:'queued'
   });
   if(insertError)throw insertError;
  }
  const dueNow=new Date().toISOString();
  const {data:tasks,error}=await db.from('ai_tasks').select('*').eq('status','queued').neq('agent_name','browser-agent').or('next_retry_at.is.null,next_retry_at.lte.'+dueNow).order('created_at',{ascending:true}).limit(3);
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
   const configuredAgentIds=new Set(['catalog-ingestion-agent','market-research','product-research','seo-agent','content-agent','marketing-agent','traffic-growth','consumer-psychology-agent','affiliate-auditor','product-quality-agent','catalog-manager','analytics-agent','business-intelligence-agent','ceo-orchestrator',...DYNAMIC_AGENT_PROFILES.map(profile=>profile.id),...[...settings.keys()].filter(id=>/^dynamic-[a-z0-9]+(?:-[a-z0-9]+){1,6}$/.test(id)),'security-auditor']);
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
   }else if(agentId==='traffic-growth'){
    agent='traffic-growth';
    const since7=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const since28=new Date(Date.now()-28*24*60*60*1000).toISOString();
    const [productResult,click7Result,click28Result,conversionResult]=await Promise.all([
     db.from('products').select('id,title,description,category,image_url,affiliate_url,partner_name,is_published').eq('is_published',true).limit(500),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since7),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since28),
     db.from('affiliate_conversions').select('status,commission_amount,currency,occurred_at').gte('occurred_at',since28).limit(2000)
    ]);
    const failed=[productResult,click7Result,click28Result,conversionResult].find(x=>x.error);
    if(failed)throw failed.error;
    const products=productResult.data||[];
    const valid=products.filter(p=>/^https:\/\//i.test(String(p.affiliate_url||'')));
    const marketAwareProducts=await attachCurrentMarketEvidence(db,valid.slice(0,12));
    let googleReport={status:'unavailable',missing:['Google read-only analytics could not be queried.'],errors:[]};
    try{googleReport=await getAgentAnalytics(db);}catch(error){googleReport={status:'error',missing:['Google read-only analytics request failed.'],errors:[String(error?.message||'Analytics unavailable.').slice(0,180)]};}
    let trendReport={source:'Google Trends public RSS',trends_collected:0,exact_product_matches:0,feed_errors:['Trend research was unavailable in this run.']};
    try{trendReport=await collectAndPersistTrendOpportunities(db);}catch(error){trendReport.feed_errors=[String(error?.message||'Trend research unavailable.').slice(0,180)];}
    const plan=buildTrafficGrowthPlan({
     products:marketAwareProducts,
     clicks7d:click7Result.count||0,
     clicks28d:click28Result.count||0,
     conversions:conversionResult.data||[],
     googleReport,
     trendReport,
     siteUrl:process.env.NEXT_PUBLIC_SITE_URL||'https://veltora-global.vercel.app'
    });
    const aiDraft=await generateConfiguredAiDraft(
     'You are Veltora Global Traffic Growth Agent. Produce a practical, prioritized organic visitor acquisition plan. Use only the supplied facts. Never invent traffic, rankings, keyword volume, product facts, country eligibility, prices, sales or commissions. No paid spend, spam, scraping, unsolicited messages, fabricated backlinks or automatic publishing. Keep all external content as owner-review drafts.',
     'Expand this deterministic evidence-based operating plan into actionable platform-native tasks and concise content drafts. Keep every metric definition and source limitation intact. Do not create products or claim worldwide availability.\n\n'+plan,
     1600
    );
    const finalPlan=aiDraft.text
     ?'TRAFFIC GROWTH PLAN — '+aiDraft.mode+'\\n\\n'+aiDraft.text+'\n\nEvidence baseline:\n'+plan
     :plan+'\n\nAI status: '+aiDraft.mode+'. '+String(aiDraft.reason||'');
    const handoffs=[];
    for(const handoff of SPECIALIST_HANDOFFS){
     const target=settings.get(handoff.agentId);
     if(!target||!target.enabled||target.integration_status!=='ready')continue;
     const cutoff=new Date(Date.now()-24*60*60*1000).toISOString();
     const {data:recent,error:recentError}=await db.from('ai_tasks')
      .select('id').eq('agent_name',handoff.agentId)
      .in('status',['queued','running','completed','failed','needs_approval'])
      .gte('created_at',cutoff).ilike('command','%TRAFFIC GROWTH HANDOFF%').limit(1);
     if(recentError)throw recentError;
     if(recent?.length)continue;
     const {data:queued,error:queueError}=await db.from('ai_tasks').insert({
      title:handoff.title,
      command:handoff.command,
      agent_name:handoff.agentId,
      status:'queued'
     }).select('id').single();
     if(queueError)throw queueError;
     handoffs.push({agent:handoff.agentId,task_id:queued.id});
    }
    status='completed';
    result=[
     finalPlan,
     '',
     'SPECIALIST WORK QUEUE: '+(handoffs.length?JSON.stringify(handoffs):'No new handoff was needed; specialists are disabled/not ready or a matching task already exists within the last 24 hours.'),
     'RUN MODE: This agent runs every six hours while enabled. Specialist handoffs are deduplicated for 24 hours.',
     'AUTOMATION SAFETY: It did not create products, change product publication, send messages, publish external posts, buy traffic, launch paid ads or spend money.'
    ].join('\n');
   }else if(agentId==='marketing-agent'){
    agent='marketing-agent';
    const {data:products,error:productError}=await db.from('products')
     .select('id,title,description,category,image_url,affiliate_url,partner_name')
     .eq('is_published',true).limit(100);
    if(productError)throw productError;
    const valid=(products||[]).filter(p=>/^https:\/\//i.test(p.affiliate_url||''));
    const marketAwareProducts=await attachCurrentMarketEvidence(db,valid.slice(0,12));
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const {count:clickCount,error:clickError}=await db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since);
    if(clickError)throw clickError;
    const trendReport=await collectAndPersistTrendOpportunities(db);
    if(!valid.length){
     status='completed';
     result='Daily marketing review completed. No campaign was drafted because the store has no published products with verified HTTPS affiliate links.\n\nTREND RESEARCH / CJ CATALOG MATCH: '+JSON.stringify(trendReport)+'.\nNo trend was converted into a new product; unmatched trends remain private research records. No social posts, messages or paid campaigns were made.';
    }else{
     const googleReport=await getAgentAnalytics(db);
     const draft=await buildMarketingDraft(marketAwareProducts,clickCount||0,googleReport);
     status='completed';
     result='Marketing review completed ('+draft.mode+').\n\nTREND RESEARCH / CJ CATALOG MATCH: '+JSON.stringify(trendReport)+'\n\n'+draft.text+'\n\nAUTOMATION SAFETY: Drafts are saved for owner review only. No social account is connected for publishing; no emails were sent; no paid ads or spend were initiated. Trend records are private research only; Product Quality remains the only publication gate.';
    }
   }else if(agentId==='consumer-psychology-agent'){
    agent='consumer-psychology-agent';
    const {data:products,error:productError}=await db.from('products')
     .select('id,title,description,category,partner_name,affiliate_url,is_published')
     .eq('is_published',true).limit(100);
    if(productError)throw productError;
    const valid=(products||[]).filter(p=>/^https:\/\//i.test(p.affiliate_url||''));
    const marketAwareProducts=await attachCurrentMarketEvidence(db,valid.slice(0,12));
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const {count:clickCount,error:clickError}=await db.from('affiliate_clicks')
     .select('id',{count:'exact',head:true}).gte('clicked_at',since);
    if(clickError)throw clickError;
    const draft=await buildConsumerPsychologyDraft(marketAwareProducts,clickCount||0);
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
    let cjProspectSnapshot=null,cjProspectReadError='';
    try{cjProspectSnapshot=await listCjAdvertiserProspects(db,500);}
    catch(error){cjProspectReadError=String(error?.message||'CJ prospect data could not be read.').slice(0,220);}
    const cjProspectLines=buildCjProspectSummary(cjProspectSnapshot,8);
    // Persist each advertiser proposal decision: pending, approved and rejected candidates
    // must not be repeatedly re-submitted to the owner inbox on later daily runs.
    let approvalProposal={created:false,candidates:0,reason:'No new verified advertiser prospects are available.'};
    if(cjProspectSnapshot?.prospects?.length){
     const priorApprovalRequests=await fetchAllRows((from,to)=>db.from('agent_approval_requests')
      .select('status,requested_payload').eq('action_type','cj_advertiser_application')
      .in('status',['pending','approved','rejected']).range(from,to),{pageSize:1000,maxRows:50000});
     // Keep the owner inbox actionable: do not create another five-advertiser
     // batch while an earlier CJ proposal is still awaiting the owner's decision.
     const pendingProposalExists=priorApprovalRequests.some(item=>item.status==='pending');
     const candidates=pendingProposalExists?[]:buildCjApplicationCandidates(
      cjProspectSnapshot.prospects.map(item=>({...item,program_url:buildCjPublisherSignupUrl(item.advertiser_id)}))
       .filter(item=>isOfficialCjPublisherSignupUrl(item.program_url,item.advertiser_id)),
      priorApprovalRequests,isOfficialCjPublisherSignupUrl,5
     );
     if(candidates.length){
      const {error:proposalError}=await db.from('agent_approval_requests').insert({
       task_id:task.id,agent_name:'market-research',action_type:'cj_advertiser_application',
       title:'CJ বিজ্ঞাপনদাতা আবেদন পর্যালোচনা · '+candidates.length+'টি প্রস্তাব',
       explanation:'এজেন্ট CJ-এর সংরক্ষিত prospect তালিকা থেকে সর্বোচ্চ ৫টি নতুন not-joined বিজ্ঞাপনদাতা বেছে দিয়েছে। আগের pending/approved/rejected প্রস্তাব পুনরায় দেখানো হবে না। এটি আবেদন জমা নয়। EPC হলো publisher performance signal—কমিশন হার নয়। কমিশন %, cookie duration, দেশগত eligibility ও পূর্ণ চুক্তির শর্ত এই রেকর্ডে নিশ্চিত নেই; আবেদন করার আগে CJ-এর অফিসিয়াল পৃষ্ঠায় সেগুলো যাচাই করতে হবে।',
       risk_level:'medium',
       requested_payload:{workflow:'cj_advertiser_application',network_key:'cj',candidates,terms_status:'not_verified',submission_status:'not_submitted'},
       status:'pending'
      });
      if(proposalError)throw proposalError;
      approvalProposal={created:true,candidates:candidates.length,reason:''};
     }else{
      approvalProposal.reason=pendingProposalExists?'An earlier CJ advertiser proposal is still awaiting owner review; additional proposal batches are paused to prevent inbox flooding.':'All currently eligible prospects already have a pending, approved or rejected Admin decision; no duplicate proposal was created.';
     }
    }
    const networks=networkResult.data||[];
    const approved=networks.filter(n=>n.status==='approved'&&n.enabled===true);
    const pending=networks.filter(n=>n.status==='applied');
    const products=productResult.data||[];
    const published=products.filter(p=>p.is_published===true&&String(p.affiliate_url||'').startsWith('https://'));
    // Official publisher/affiliate landing pages only. This is public research,
    // not an application, login, or claim of publisher approval.
    const officialPrograms=[
     {name:'CJ Affiliate',url:'https://www.cj.com/support',signup:'https://www.cj.com/join',note:'Only the already-connected CJ network is in scope. Confirm publisher account access, joined advertiser relationship, official tracking-link status and country-specific merchant evidence. This public page check does not submit an application or alter account relationships.'}
    ];
    const sourceChecks=await Promise.all(officialPrograms.map(async item=>{
     try{
      const response=await fetch(item.url,{method:'GET',redirect:'follow',signal:AbortSignal.timeout(12000),cache:'no-store',headers:{'user-agent':'VeltoraGlobalPartnerResearch/1.0','accept':'text/html,application/xhtml+xml'}});
      const html=await response.text();
      const title=String(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,160);
      return {...item,http_status:response.status,reachable:response.ok,final_url:response.url,page_title:title||'Title unavailable'};
     }catch(error){return {...item,reachable:false,http_status:null,page_title:'Fetch unavailable',fetch_error:String(error?.message||'request failed').slice(0,120)};}
    }));
    const lines=[
     'AFFILIATE NETWORK RESEARCH — CJ-ONLY LIVE OFFICIAL PUBLISHER SOURCES',
     'This agent checked public official network pages at run time and compared them with Veltora account records. It does not log in, submit applications, accept terms, or claim approval.',
     'Official programme pages checked: '+sourceChecks.length+'. Reachable now: '+sourceChecks.filter(x=>x.reachable).length+'.',
     ...sourceChecks.map(x=>'\n'+x.name+' — '+(x.reachable?'OFFICIAL PAGE REACHABLE (HTTP '+x.http_status+')':'PAGE CHECK UNAVAILABLE')+'\nPublisher/signup entry: '+x.signup+'\nOfficial source: '+x.url+'\nPage title: '+x.page_title+'\nRequirements/notes: '+x.note),
     '',
     'BANGLADESH ELIGIBILITY: Not confirmed by these public landing pages. Each network and each advertiser must confirm Bangladesh publisher residence, audience geography, tax/payment onboarding, and promotional-property acceptance before application or promotion.',
     'Veltora website property to disclose: https://veltora-global.vercel.app/',
     'Network accounts recorded: '+networks.length+'. Approved and enabled: '+approved.length+'. Applications marked submitted: '+pending.length+'.',
     'Published products with HTTPS affiliate destinations: '+published.length+'. Total products: '+products.length+'.',
     'Tracked outbound clicks in the last 7 days: '+(clickResult.count||0)+'.',
     'CJ OWNER APPROVAL INBOX: '+(approvalProposal.created?approvalProposal.candidates+' new advertiser candidate(s) submitted to Admin Approval Center for review.':approvalProposal.reason),
     '',
     ...cjProspectLines,
     cjProspectReadError?'CJ prospect read warning: '+cjProspectReadError:'CJ prospect data read: successful.',
     '',
     'NEXT EXECUTION RULES',
     '1. Prioritise official publisher account onboarding and direct brand programmes that accept the publisher’s actual country and promotional property.',
     '2. Never submit an application, accept legal terms, provide tax/bank details, or represent a network as approved without the account owner and provider confirmation.',
     '3. After genuine approval, connect provider-issued credentials in the secure Admin vault; then the matching network adapter must verify the exact promotional property and fetch paginated product data.',
     '4. Import only provider-issued tracking URLs and sourced product facts. Keep products unpublished until the existing strict link, disclosure, and country-availability checks pass.',
     '5. Do not describe a reachable signup page as an approval, an API integration, or a working product feed.',
     '',
     'SAFETY: No brand was contacted, no application was submitted, no account status or product data was changed, and no approval or commission is claimed.'
    ];
    status='completed';result=lines.join('\n');
   }else if(agentId==='product-quality-agent'){
    agent='product-quality-agent';
    const [productResult,markets,networkResult,partnerResult]=await Promise.all([
     db.from('products').select('id,title,description,category,image_url,affiliate_url,affiliate_network,partner_name,disclosure,link_verified_at,is_published,commission_rate,commission_type').limit(2000),
     // PostgREST's project-level max_rows is 1,000. Fetch every evidence page so
     // later products are not incorrectly treated as missing market proof.
     fetchAllRows((from,to)=>db.from('product_market_availability')
      .select('product_id,country_code,availability_status,merchant_destination_url,evidence_url,evidence_type,delivery_note,verified_at,expires_at')
      .range(from,to),{pageSize:1000,maxRows:50000}),
     db.from('affiliate_network_accounts').select('id,network_key,status,enabled'),
     db.from('affiliate_partners').select('name,source_type,network_account_id,active,program_status')
    ]);
    if(productResult.error)throw productResult.error;
    if(networkResult.error)throw networkResult.error;
    if(partnerResult.error)throw partnerResult.error;
    const products=productResult.data||[],networks=networkResult.data||[],partners=partnerResult.data||[];
    const normalizeNetworkKey=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/affiliate$/,'');
    const approvedNetworks=new Set(networks.filter(n=>n.status==='approved'&&n.enabled===true).map(n=>normalizeNetworkKey(n.network_key)));
    const byProduct=new Map();
    for(const row of markets){const list=byProduct.get(row.product_id)||[];list.push(row);byProduct.set(row.product_id,list);}
    const drafts=products.filter(p=>p.is_published!==true);
    const eligible=[];
    const blockers={invalid_or_unapproved_network:0,missing_or_unapproved_advertiser_program:0,invalid_tracking_url:0,unverified_or_stale_tracking_link:0,incomplete_product_facts:0,missing_affiliate_disclosure:0,missing_current_market_evidence:0};
    for(const p of products){
     const network=normalizeNetworkKey(p.affiliate_network);
     const approved=approvedNetworks.has(network);
     const advertiserApproved=hasApprovedAdvertiserProgram(partners,p,networks);
     const validUrl=isAcceptableHttpsUrl(String(p.affiliate_url||''));
     const verifiedAt=resolveVerifiedLinkTimestamp(p,p.affiliate_url);
     const facts=Boolean(String(p.title||'').trim()&&String(p.description||'').trim().length>=40&&String(p.category||'').trim()&&isAcceptableHttpsUrl(String(p.image_url||''))&&String(p.partner_name||'').trim());
     const disclosure=/affiliate|commission/i.test(String(p.disclosure||''));
     const market=hasCurrentMarketEvidence(byProduct.get(p.id)||[]);
     let pass=true;
     if(!approved){blockers.invalid_or_unapproved_network++;pass=false;}
     if(!advertiserApproved){blockers.missing_or_unapproved_advertiser_program++;pass=false;}
     if(!validUrl){blockers.invalid_tracking_url++;pass=false;}
     if(!verifiedAt){blockers.unverified_or_stale_tracking_link++;pass=false;}
     if(!facts){blockers.incomplete_product_facts++;pass=false;}
     if(!disclosure){blockers.missing_affiliate_disclosure++;pass=false;}
     if(!market){blockers.missing_current_market_evidence++;pass=false;}
     if(pass){if(p.is_published!==true)eligible.push(p);}
     else if(p.is_published===true){blockers.published_product_failed_gate=(blockers.published_product_failed_gate||0)+1;}
    }
    let autoPublished=0,autoUnpublished=0;
    const newlyPublished=[];
    for(const p of eligible){
     const {data,error}=await db.from('products').update({is_published:true})
      .eq('id',p.id).eq('is_published',false)
      .eq('affiliate_url',p.affiliate_url).eq('link_verified_at',p.link_verified_at)
      .select('id').maybeSingle();
     if(error)throw error;
     if(data){
      autoPublished++;
      const evidenceRows=byProduct.get(p.id)||[];
      const marketVerifiedAt=evidenceRows
       .filter(row=>row.availability_status==='available'&&row.verified_at)
       .map(row=>String(row.verified_at)).sort().at(-1)||'';
      newlyPublished.push({...p,market_verified_at:marketVerifiedAt});
     }
    }
    const contentControl=settings.get('content-agent');
    const marketingControl=settings.get('marketing-agent');
    const handoffTasks=buildProductPublicationHandoffTasks(newlyPublished,{
     contentEnabled:contentControl?.enabled===true&&contentControl?.integration_status==='ready',
     marketingEnabled:marketingControl?.enabled===true&&marketingControl?.integration_status==='ready'
    });
    const handoffTaskIds=[];
    for(const handoff of handoffTasks){
     const {data:existing,error:lookupError}=await db.from('ai_tasks')
      .select('id').eq('title',handoff.title).limit(1).maybeSingle();
     if(lookupError)throw lookupError;
     if(existing){handoffTaskIds.push(existing.id);continue;}
     const {data:queuedHandoff,error:handoffError}=await db.from('ai_tasks').insert({
      title:handoff.title,command:handoff.command,agent_name:handoff.agent_name,status:'queued',max_attempts:3
     }).select('id').maybeSingle();
     if(handoffError)throw handoffError;
     if(queuedHandoff?.id)handoffTaskIds.push(queuedHandoff.id);
    }
    for(const p of products.filter(item=>item.is_published===true)){
     const network=normalizeNetworkKey(p.affiliate_network),approved=approvedNetworks.has(network);
     const advertiserApproved=hasApprovedAdvertiserProgram(partners,p,networks);
     const validUrl=isAcceptableHttpsUrl(String(p.affiliate_url||''));
     const verifiedAt=resolveVerifiedLinkTimestamp(p,p.affiliate_url);
     const facts=Boolean(String(p.title||'').trim()&&String(p.description||'').trim().length>=40&&String(p.category||'').trim()&&isAcceptableHttpsUrl(String(p.image_url||''))&&String(p.partner_name||'').trim());
     const disclosure=/affiliate|commission/i.test(String(p.disclosure||''));
     const market=hasCurrentMarketEvidence(byProduct.get(p.id)||[]);
     if(approved&&advertiserApproved&&validUrl&&verifiedAt&&facts&&disclosure&&market)continue;
     const {data,error}=await db.from('products').update({is_published:false})
      .eq('id',p.id).eq('is_published',true)
      .eq('affiliate_url',p.affiliate_url).eq('link_verified_at',p.link_verified_at)
      .select('id').maybeSingle();
     if(error)throw error;
     if(data)autoUnpublished++;
    }
    const initiallyPublished=products.filter(p=>p.is_published===true).length;
    const totalPublishedAfterChecks=initiallyPublished-autoUnpublished+autoPublished;
    const totalDraftsAfterChecks=products.length-totalPublishedAfterChecks;
    const retainedPublished=initiallyPublished-autoUnpublished;
    status='completed';
    result=[
     'AUTOMATIC PRODUCT PUBLICATION AGENT — SERVER-SIDE VALIDATION',
     'Products reviewed: '+products.length+'.',
     'Drafts at start: '+drafts.length+'.',
     'Newly published after all checks passed: '+autoPublished+'.',
     'Previously published and retained after revalidation: '+retainedPublished+'.',
     'Previously published but unpublished after failing a gate: '+autoUnpublished+'.',
     'Total published after checks: '+totalPublishedAfterChecks+'.',
     'Total drafts held after checks: '+totalDraftsAfterChecks+'.',
     'New-publication specialist handoff task IDs (existing idempotent tasks included): '+JSON.stringify(handoffTaskIds)+'.',
     'Blocker counts (a product may have more than one): '+JSON.stringify(blockers)+'.',
     'Publication requires an enabled, approved affiliate network and a separate active, approved advertiser programme record; acceptable HTTPS provider tracking URL; an existing trusted timestamp for that exact URL; complete product facts and HTTPS image; affiliate disclosure; and current country-specific merchant evidence.',
     'No verification timestamp, market evidence, product fact or affiliate approval was fabricated. Ineligible products remain unpublished.'
    ].join('\n');
   }else if(agentId==='business-intelligence-agent'){
    agent='business-intelligence-agent';
    const periodEnd=new Date();
    const periodStart=new Date(periodEnd.getTime()-30*24*60*60*1000);
    const periodStartIso=periodStart.toISOString();
    const [productResult,clickResult,conversionResult,networkResult,partnerResult,trendResult,taskResult,logResult]=await Promise.all([
     db.from('products').select('id,title,category,partner_name,affiliate_network,is_published,created_at').limit(3000),
     db.from('affiliate_clicks').select('id,clicked_at,product_title,partner_name,destination_host').gte('clicked_at',periodStartIso).limit(10000),
     db.from('affiliate_conversions').select('status,payout_status,commission_amount,currency,network_name,occurred_at,product_id').gte('created_at',periodStartIso).limit(5000),
     db.from('affiliate_network_accounts').select('network_key,display_name,status,enabled'),
     db.from('affiliate_partners').select('name,active,program_status,source_type'),
     fetchAllRows((from,to)=>db.from('trend_opportunities').select('trend_title,category,geography,evaluation_status,observed_at,advertiser_joined,advertiser_active').gte('observed_at',periodStartIso).range(from,to),{pageSize:1000,maxRows:10000}),
     fetchAllRows((from,to)=>db.from('ai_tasks').select('id,agent_name,status,created_at,updated_at,last_error').gte('created_at',periodStartIso).range(from,to),{pageSize:1000,maxRows:10000}),
     fetchAllRows((from,to)=>db.from('agent_logs').select('agent_name,action_summary,created_at').gte('created_at',periodStartIso).range(from,to),{pageSize:1000,maxRows:10000})
    ]);
    const sources=[productResult,clickResult,conversionResult,networkResult,partnerResult,trendResult,taskResult,logResult];
    const failedSource=sources.find(source=>source.error);
    if(failedSource)throw failedSource.error;
    const products=productResult.data||[],clicks=clickResult.data||[],conversions=conversionResult.data||[];
    const networks=networkResult.data||[],partners=partnerResult.data||[],trends=trendResult||[];
    const tasks=taskResult||[],logs=logResult||[];
     const googleReport=await getAgentAnalytics(db);
     const ga4Rows=Array.isArray(googleReport.ga4?.rows)?googleReport.ga4.rows:[];
     const searchRows=Array.isArray(googleReport.searchConsole?.rows)?googleReport.searchConsole.rows:[];
     const ga4Sessions=ga4Rows.reduce((sum,row)=>sum+Number(row.sessions||0),0);
     const organicSearchSessions=ga4Rows.filter(row=>/organic search/i.test(String(row.channel||row.channelGroup||''))).reduce((sum,row)=>sum+Number(row.sessions||0),0);
     const searchConsoleClicks=Number(googleReport.searchConsole?.totalClicks??searchRows.reduce((sum,row)=>sum+Number(row.clicks||0),0));
     const searchConsoleImpressions=Number(googleReport.searchConsole?.totalImpressions??searchRows.reduce((sum,row)=>sum+Number(row.impressions||0),0));
     const analyticsSummary={
      status:googleReport.status||'not_configured',
      source:googleReport.source||'Google read-only API',
      snapshot:googleReport.snapshot===true,
      generated_at:googleReport.generatedAt||null,
      ga4_sessions:ga4Sessions,search_console_clicks:searchConsoleClicks,
       ga4:{sessions:ga4Sessions,organic_search_sessions:organicSearchSessions,range:ga4Rows[0]?.range||googleReport.range?.ga4||googleReport.dateRanges?.ga4||null},
      search_console:{clicks:searchConsoleClicks,impressions:searchConsoleImpressions,range:googleReport.searchConsole?.range||googleReport.range?.searchConsole||googleReport.dateRanges?.searchConsole||null,top_queries:searchRows.slice(0,8)}
     };
    const groupCount=(rows,keyFn)=>rows.reduce((acc,row)=>{const key=String(keyFn(row)||'Unknown');acc[key]=(acc[key]||0)+1;return acc;},{});
    const published=products.filter(row=>row.is_published===true);
    const drafts=products.filter(row=>row.is_published!==true);
    const approvedNetworks=networks.filter(row=>row.status==='approved'&&row.enabled===true);
    const approvedPartners=partners.filter(row=>row.active===true&&row.program_status==='approved');
    const approvedConversions=conversions.filter(row=>row.status==='approved');
    const pendingConversions=conversions.filter(row=>row.status==='pending');
    const rejectedConversions=conversions.filter(row=>row.status==='rejected');
    const commissionByCurrency=approvedConversions.reduce((acc,row)=>{const currency=String(row.currency||'UNKNOWN');acc[currency]=(acc[currency]||0)+Number(row.commission_amount||0);return acc;},{});
    const taskCounts=groupCount(tasks,row=>row.status);
    const agentTaskCounts=groupCount(tasks,row=>row.agent_name);
    const categoryCounts=groupCount(products,row=>row.category);
    const clickPartnerCounts=groupCount(clicks,row=>row.partner_name);
    const clickProductCounts=groupCount(clicks,row=>row.product_title);
    const trendStatusCounts=groupCount(trends,row=>row.evaluation_status);
    const topEntries=object=>Object.entries(object).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([label,count])=>({label,count}));
    const insights=[];
    const recommendations=[];
    if(!approvedNetworks.length)insights.push({level:'critical',topic:'monetization_access',finding:'No enabled and approved affiliate network is recorded in the current account data.'});
    if(!approvedPartners.length)insights.push({level:'critical',topic:'advertiser_access',finding:'No active advertiser programme is marked approved; catalog expansion is constrained by partner access.'});
    if(published.length===0)insights.push({level:'critical',topic:'catalog',finding:'No published products are currently recorded.'});
    else if(published.length<20)insights.push({level:'high',topic:'catalog_depth',finding:'The published catalog is still small for a multi-category global marketplace.'});
    if(clicks.length>0&&conversions.length===0)insights.push({level:'high',topic:'measurement',finding:'Outbound clicks are recorded but no conversion rows appear in the 30-day ledger; verify network reporting and attribution before judging sales performance.'});
    if(clicks.length===0)insights.push({level:'high',topic:'demand_validation',finding:'No outbound affiliate clicks were recorded in the 30-day click ledger; first validate discovery, product appeal and click tracking.'});
    if(drafts.length>published.length)insights.push({level:'medium',topic:'publication_bottleneck',finding:'Draft inventory exceeds published inventory; inspect the strict quality-gate reasons rather than weakening approval checks.'});
    if(trends.length===0)insights.push({level:'medium',topic:'market_research',finding:'No trend opportunity observations were recorded in this 30-day window.'});
    const concentration=topEntries(groupCount(published,row=>row.partner_name));
    if(concentration.length===1&&published.length>=5)insights.push({level:'medium',topic:'partner_concentration',finding:'Published inventory depends on one recorded advertiser/partner; diversify only through genuinely approved programmes.'});
    if((taskCounts.queued||0)>5)insights.push({level:'high',topic:'agent_capacity',finding:(taskCounts.queued||0)+' tasks remain queued in the last 30 days; resolve worker throughput and task prioritization before adding more workload.'});
    recommendations.push({priority:1,action:'Expand approved advertiser coverage',why:'More approved partner programmes are the prerequisite for genuine catalog breadth.',owner:'market-research',success_measure:'Active approved advertiser programme count increases with provider evidence.'});
    recommendations.push({priority:2,action:'Resolve the largest product-quality blockers',why:'Keep the publication gate strict and improve source facts, exact tracking-link evidence, image and current market evidence.',owner:'product-quality-agent',success_measure:'More eligible real products pass the existing gate without relaxing criteria.'});
    recommendations.push({priority:3,action:'Reconcile outbound clicks with network conversion reports',why:'Separate visits, outbound clicks, conversions and approved commissions; investigate missing attribution.',owner:'analytics-agent',success_measure:'Dated network conversion records reconcile with Veltora click and commission reporting.'});
    recommendations.push({priority:4,action:'Prioritize categories using observed demand and actual click evidence',why:'Avoid filling the marketplace with unsupported products or unmeasured categories.',owner:'marketing-agent',success_measure:'Category-level click and search evidence informs the next content/product priorities.'});
    if((taskCounts.queued||0)>5)recommendations.push({priority:5,action:'Clear the oldest queued agent tasks and cap duplicate handoffs',why:'A growing queue delays analysis and operating decisions.',owner:'ceo-orchestrator',success_measure:'Queued task count falls and completed task outcomes are recorded.'});
    const metrics={
     period_days:30,
     products:{total:products.length,published:published.length,drafts:drafts.length,categories:topEntries(categoryCounts),published_by_partner:concentration},
     affiliate:{registered_networks:networks.length,approved_enabled_networks:approvedNetworks.length,active_approved_advertisers:approvedPartners.length,registered_advertisers:partners.length},
     demand:{outbound_clicks:clicks.length,clicks_by_partner:topEntries(clickPartnerCounts),top_clicked_products:topEntries(clickProductCounts)},
     commissions:{total_records:conversions.length,approved:approvedConversions.length,pending:pendingConversions.length,rejected:rejectedConversions.length,approved_amount_by_currency:commissionByCurrency},
     market_research:{observations:trends.length,status_counts:trendStatusCounts,top_geographies:topEntries(groupCount(trends,row=>row.geography)),joined_active_observations:trends.filter(row=>row.advertiser_joined===true&&row.advertiser_active===true).length},
     operations:{tasks:tasks.length,task_status_counts:taskCounts,task_counts_by_agent:agentTaskCounts,agent_log_entries:logs.length},
      analytics:analyticsSummary
    };
    const sourceStatus={products:{rows:products.length},clicks:{rows:clicks.length,window:'30 days'},conversions:{rows:conversions.length,window:'30 days'},networks:{rows:networks.length},advertisers:{rows:partners.length},trend_opportunities:{rows:trends.length},tasks:{rows:tasks.length},agent_logs:{rows:logs.length},google_analytics:{status:analyticsSummary.status,source:analyticsSummary.source,snapshot:analyticsSummary.snapshot,generated_at:analyticsSummary.generated_at},search_console:{status:analyticsSummary.status,source:analyticsSummary.source,snapshot:analyticsSummary.snapshot}};
    const snapshotKey=periodEnd.toISOString().slice(0,10);
    // Compare today's metrics with the latest earlier saved daily snapshot.
    const {data:previousSnapshot,error:previousSnapshotError}=await db.from('business_intelligence_snapshots')
     .select('snapshot_key,metrics').lt('snapshot_key',snapshotKey)
     .order('snapshot_key',{ascending:false}).limit(1).maybeSingle();
    if(previousSnapshotError)throw previousSnapshotError;
    const comparison={baseline_date:previousSnapshot?.snapshot_key||null,days_since_baseline:previousSnapshot
     ?Math.max(1,Math.round((new Date(snapshotKey+'T00:00:00Z').getTime()-new Date(previousSnapshot.snapshot_key+'T00:00:00Z').getTime())/86400000)):null,changes:{}};
    if(previousSnapshot?.metrics){
     const previous=previousSnapshot.metrics;
     const tracked=[['products.total','products','total'],['products.published','products','published'],['products.drafts','products','drafts'],['demand.outbound_clicks','demand','outbound_clicks'],['commissions.total_records','commissions','total_records'],['commissions.approved','commissions','approved'],['affiliate.active_approved_advertisers','affiliate','active_approved_advertisers'],['market_research.observations','market_research','observations'],['operations.tasks','operations','tasks'],['analytics.ga4.sessions','analytics','ga4_sessions'],['analytics.search_console.clicks','analytics','search_console_clicks']];
     for(const [key,section,field] of tracked){
      const before=Number(previous?.[section]?.[field]||0),after=Number(metrics?.[section]?.[field]||0);
      comparison.changes[key]={previous:before,current:after,delta:after-before};
     }
     const clickDelta=comparison.changes['demand.outbound_clicks'].delta;
     const publishedDelta=comparison.changes['products.published'].delta;
     const partnerDelta=comparison.changes['affiliate.active_approved_advertisers'].delta;
     if(clickDelta>0)insights.push({level:'positive',topic:'demand_trend',finding:'Tracked outbound affiliate clicks increased by '+clickDelta+' compared with the previous saved snapshot.'});
     else if(clickDelta<0)insights.push({level:'medium',topic:'demand_trend',finding:'Tracked outbound affiliate clicks decreased by '+Math.abs(clickDelta)+' compared with the previous saved snapshot; investigate traffic and product-page changes.'});
     if(publishedDelta>0)insights.push({level:'positive',topic:'catalog_progress',finding:publishedDelta+' additional products are published compared with the previous saved snapshot.'});
     else if(publishedDelta<0)insights.push({level:'high',topic:'catalog_progress',finding:'Published product count decreased by '+Math.abs(publishedDelta)+'; review availability and publication-gate outcomes.'});
     if(partnerDelta>0)insights.push({level:'positive',topic:'partner_diversification',finding:partnerDelta+' additional approved advertiser programmes are active compared with the previous saved snapshot.'});
     else if(partnerDelta<0)insights.push({level:'high',topic:'partner_diversification',finding:'Active approved advertiser programmes decreased by '+Math.abs(partnerDelta)+'; verify programme status with the network.'});
    }else comparison.status='first_snapshot_no_historical_baseline';
    metrics.comparison=comparison;
    const {data:savedSnapshot,error:snapshotError}=await db.from('business_intelligence_snapshots').upsert({
     snapshot_key:snapshotKey,period_start:periodStartIso,period_end:periodEnd.toISOString(),
     metrics,insights,recommendations,source_status:sourceStatus,updated_at:periodEnd.toISOString()
    },{onConflict:'snapshot_key'}).select('id,snapshot_key').single();
    if(snapshotError)throw snapshotError;
    status='completed';
    result=[
     'BUSINESS INTELLIGENCE & STRATEGY REPORT — '+snapshotKey,
     'Persistent snapshot saved: #'+savedSnapshot.id+' (one consolidated record per business day).',
     'Analysis window: '+periodStartIso+' through '+periodEnd.toISOString()+'.',
     'BUSINESS DASHBOARD DATA: '+JSON.stringify(metrics)+'.',
     'EVIDENCE-BASED FINDINGS: '+JSON.stringify(insights)+'.',
     'PRIORITIZED ACTION PLAN: '+JSON.stringify(recommendations)+'.',
     'SOURCE COVERAGE: '+JSON.stringify(sourceStatus)+'.',
     'This agent organizes business data and recommendations; it does not change products, weaken quality rules, spend money, submit applications, or publish externally. Google Analytics and Search Console values are included only from the connected read-only snapshot and remain distinct from affiliate clicks, conversions and commissions.'
    ].join('\n');
   }else if(agentId==='affiliate-auditor'){
    agent='affiliate-auditor';
    const [productResult,networkResult,partnerResult,markets]=await Promise.all([
     db.from('products').select('id,title,description,category,image_url,affiliate_url,affiliate_network,partner_name,disclosure,link_verified_at,is_published,commission_rate,commission_type').limit(2000),
     db.from('affiliate_network_accounts').select('id,network_key,status,enabled'),
     db.from('affiliate_partners').select('name,source_type,network_account_id,active,program_status'),
     fetchAllRows((from,to)=>db.from('product_market_availability').select('product_id,country_code,availability_status,merchant_destination_url,evidence_url,evidence_type,delivery_note,verified_at,expires_at').range(from,to),{pageSize:1000,maxRows:50000})
    ]);
    const failed=[productResult,networkResult,partnerResult].find(x=>x.error);if(failed)throw failed.error;
    const products=productResult.data||[],networks=networkResult.data||[],partners=partnerResult.data||[];
    const normalizeKey=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/affiliate$/,'');
    const approvedNetworks=new Set(networks.filter(n=>n.status==='approved'&&n.enabled===true).map(n=>normalizeKey(n.network_key)));
    const evidenceByProduct=new Map();for(const row of markets){const rows=evidenceByProduct.get(row.product_id)||[];rows.push(row);evidenceByProduct.set(row.product_id,rows);}
    const blockers={unapproved_network:0,unapproved_advertiser_program:0,invalid_https_tracking_url:0,missing_or_stale_link_verification:0,missing_current_market_evidence:0,missing_disclosure:0};
    const affected=[];
    for(const p of products){
     const reasons=[];
     if(!approvedNetworks.has(normalizeKey(p.affiliate_network))){blockers.unapproved_network++;reasons.push('network not approved/enabled');}
     if(!hasApprovedAdvertiserProgram(partners,p,networks)){blockers.unapproved_advertiser_program++;reasons.push('advertiser programme not approved');}
     if(!isAcceptableHttpsUrl(String(p.affiliate_url||''))){blockers.invalid_https_tracking_url++;reasons.push('tracking URL invalid');}
     if(!resolveVerifiedLinkTimestamp(p,p.affiliate_url)){blockers.missing_or_stale_link_verification++;reasons.push('exact tracking URL verification missing/stale');}
     if(!hasCurrentMarketEvidence(evidenceByProduct.get(p.id)||[])){blockers.missing_current_market_evidence++;reasons.push('current country evidence missing');}
     if(!/affiliate|commission/i.test(String(p.disclosure||''))){blockers.missing_disclosure++;reasons.push('affiliate disclosure missing');}
     if(reasons.length&&affected.length<12)affected.push({title:p.title||'Untitled',published:p.is_published===true,reasons});
    }
    status='completed';result=[
     'AFFILIATE DESTINATION & COMPLIANCE AUDIT — READ ONLY',
     'Products checked: '+products.length+'. Published: '+products.filter(p=>p.is_published===true).length+'. Drafts: '+products.filter(p=>p.is_published!==true).length+'.',
     'HTTPS tracking destinations: '+products.filter(p=>isAcceptableHttpsUrl(String(p.affiliate_url||''))).length+'.',
      'Published product commission-rate coverage: '+products.filter(p=>p.is_published===true&&affiliateAudit.hasCommissionRateValue(p.commission_rate)).length+' of '+products.filter(p=>p.is_published===true).length+' have a positive numeric rate; '+products.filter(p=>p.is_published===true&&!affiliateAudit.hasCommissionRateValue(p.commission_rate)).length+' are null, blank or zero. '+products.filter(p=>p.is_published===true&&affiliateAudit.hasKnownCommissionType(p.commission_type)).length+' have a known commission type; '+products.filter(p=>p.is_published===true&&!affiliateAudit.hasKnownCommissionType(p.commission_type)).length+' have unknown commission type. Missing values are informational, are never inferred from EPC/clicks, and do not invalidate an otherwise verified tracking URL.',
     'Exact-link verification timestamps, network approval, advertiser programme approval, current country evidence and disclosure were checked separately.',
     'Blocker counts (one product may have multiple blockers): '+JSON.stringify(blockers)+'.',
     'First affected products: '+JSON.stringify(affected)+'.',
     'No affiliate links were clicked, no external destination was fetched, and no product records were changed.'
    ].join('\\n');
   }else if(agentId==='catalog-manager'){
    agent='catalog-manager';const {data:p,error:e}=await db.from('products').select('id,title,description,category,image_url,affiliate_url,merchant_url,network_product_id,is_published').limit(2000);if(e)throw e;
    const rows=p||[],published=rows.filter(x=>x.is_published===true),drafts=rows.filter(x=>x.is_published!==true);
    const issues={missing_title:0,short_description:0,missing_category:0,missing_https_image:0,missing_https_affiliate_url:0};
    const shortDescriptionItems=[];
    for(const item of rows){if(!String(item.title||'').trim())issues.missing_title++;if(String(item.description||'').trim().length<80){issues.short_description++;shortDescriptionItems.push({id:item.id,title:item.title,published:item.is_published===true,description_length:String(item.description||'').trim().length});}if(!String(item.category||'').trim())issues.missing_category++;if(!isAcceptableHttpsUrl(String(item.image_url||'')))issues.missing_https_image++;if(!isAcceptableHttpsUrl(String(item.affiliate_url||'')))issues.missing_https_affiliate_url++;}
    const titleGroups=classifyDuplicateTitleGroups(rows);
    const possibleDuplicates=titleGroups.filter(group=>group.classification==='possible_duplicate');
    const platformVariants=titleGroups.filter(group=>group.classification==='distinct_platform_variants');
    status='completed';result=[
     'CATALOG INTEGRITY REPORT — READ ONLY',
     'Total products: '+rows.length+'. Published: '+published.length+'. Draft: '+drafts.length+'.',
     'Data-quality issues: '+JSON.stringify(issues)+'.',
     'Short-description records needing review: '+JSON.stringify(shortDescriptionItems.slice(0,10))+'.',
     'Possible duplicate records requiring human review: '+JSON.stringify(possibleDuplicates)+'.',
     'Same-title records confirmed as distinct Mac/Windows platform variants: '+JSON.stringify(platformVariants)+'.',
     'Priority: resolve genuine product fact, image and seller tracking evidence gaps. Do not merge separate platform editions solely because their titles match.',
     'No product records were changed.'
    ].join('\\n');
   }else if(agentId==='analytics-agent'){
    agent='analytics-agent';
    let commissionSync={status:'not_run',synced:0,message:'CJ commission sync was not run.'};
    try{commissionSync=await syncCjCommissions(db);}catch(error){commissionSync={status:'error',synced:0,message:String(error?.message||'CJ commission sync failed.').slice(0,220)};}
    const since=new Date(Date.now()-7*24*60*60*1000).toISOString();
    const [clickResult,conversionResult]=await Promise.all([
     db.from('affiliate_clicks').select('id,clicked_at,product_title,partner_name,destination_host').gte('clicked_at',since).limit(2000),
     db.from('affiliate_conversions').select('status,payout_status,commission_amount,currency,network_name,occurred_at')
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
    const googleReport=await getAgentAnalytics(db);
    const ga4Summary=googleReport.ga4
     ?JSON.stringify(googleReport.ga4.rows.slice(0,8))
     :'not available';
    const searchSummary=googleReport.searchConsole
     ?JSON.stringify(googleReport.searchConsole.rows.slice(0,12))
     :'not available';
    status=commissionSync.status==='error'?'failed':'completed';
    const describeAnalyticsRange=range=>range?.startDate&&range?.endDate?(range.startDate+' to '+range.endDate):'date range not supplied by source';
    const ga4Range=googleReport.ga4?.rows?.[0]?.range||googleReport.range?.ga4||googleReport.dateRanges?.ga4;
    const searchConsoleRange=googleReport.searchConsole?.range||googleReport.range?.searchConsole||googleReport.dateRanges?.searchConsole;
    result=[
     'AFFILIATE ANALYTICS & COMMISSION SYNC',
     'CJ Commission Detail API sync: '+commissionSync.status+'. Records processed: '+Number(commissionSync.synced||0)+'. Pages: '+Number(commissionSync.pages||0)+'.',
     commissionSync.message,
     'Recorded outbound affiliate clicks in the last 7 days: '+(clickResult.data?.length||0)+'.',
     'Top clicked product/seller pairs: '+JSON.stringify(Object.entries((clickResult.data||[]).reduce((acc,row)=>{const key=String(row.product_title||'Unknown product')+' — '+String(row.partner_name||'Unknown seller');acc[key]=(acc[key]||0)+1;return acc;},{})).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([label,count])=>({label,count})))+'.',
     (googleReport.snapshot
      ?'Google analytics source: OpenSEO connected OAuth dated snapshot; snapshot generated at: '+(googleReport.generatedAt||'not applicable')+'; snapshot status: connected. Direct worker Google API status: '+(googleReport.liveApiStatus||'not queried')+' (optional direct-worker path; not required for this OpenSEO snapshot).'+((googleReport.liveApiErrors||[]).length?' Direct-worker diagnostics: '+googleReport.liveApiErrors.join('; ')+'.':'')
      :'Google analytics source: '+(googleReport.source||'Google read-only API')+'; snapshot generated at: '+(googleReport.generatedAt||'not applicable')+'; status: '+googleReport.status+'. Missing configuration: '+(googleReport.missing||[]).join(', ')+'. Errors: '+(googleReport.errors||[]).join('; ')+'. Live Google API status: '+(googleReport.liveApiStatus||googleReport.status)+'. Live API missing configuration: '+(googleReport.liveApiMissing||[]).join(', ')+'.'),
     'GA4 sessions/users/engagement by channel and landing page ('+describeAnalyticsRange(ga4Range)+'): '+ga4Summary+'.',
     'Search Console queries/pages/countries ('+describeAnalyticsRange(searchConsoleRange)+'): '+searchSummary+'.',
     'GA4 sessions and Search Console clicks/impressions are separate measurements from affiliate outbound clicks; do not equate any one of them with sales or commissions.',
     'Commission ledger: '+conversions.length+' total records; '+approved.length+' approved; '+pending.length+' pending; '+rejected.length+' rejected.',
     'Net approved USD commission recorded (including provider corrections): ' + approvedUsd.toFixed(2) + ' USD.',
     'Only accepted/locked/closed transactions count as approved. Pending transactions are not withdrawable income; actual payout timing and withdrawals remain controlled by CJ.',
     'CJ payout stages: ' + preparedForPayment.length + ' prepared for payment; ' + inPayoutCycle.length + ' in payout cycle. Confirm actual available funds in the CJ publisher payout dashboard.',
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
      .in('agent_name',['market-research','product-research','product-quality-agent','seo-agent','content-agent','marketing-agent','consumer-psychology-agent','affiliate-auditor','catalog-manager','analytics-agent','business-intelligence-agent'])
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
    const readinessReport=buildAgentReadinessReport(agentSettings||[]);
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
     'AGENT READINESS & BLOCKERS:',
     readinessReport,
     '',
     'SPECIALIST AGENT HANDOFFS — shared task ledger, latest 24 hours:',
     handoffReport,
     '',
     'CEO NEXT-ACTION RULE: resolve upstream blockers first; do not ask marketing/content agents to promote products until Product Research and Affiliate Auditor confirm publishable product data. SEO may optimize only real indexable pages. Analytics reports provider-confirmed commissions only.',
     'Priority: obtain a genuine approved affiliate relationship, verify provider-issued tracking and country-specific availability, publish only eligible products, then grow qualified organic traffic.',
     'The CEO summary itself is read-only; the following registry step may create a missing bounded specialist profile and queue its work, without changing storefront or product records.'
    ].join('\n');
    // CEO can provision a missing, bounded specialist role from the capability registry.
    // The generic runtime executes these roles against verified business evidence; it cannot write code or perform external actions.
    const dynamicAgentProvisioning=[];
    const uncoveredProfiles=getUncoveredDynamicProfiles([...settings.values()]);
    for(const profile of uncoveredProfiles){
     const {data:createdProfile,error:profileError}=await db.from('agent_settings').insert({
      id:profile.id,display_name:profile.display_name,enabled:true,integration_status:'ready',
      description:profile.description,capabilities:profile.capabilities
     }).select('id,display_name,enabled,integration_status,description,capabilities').maybeSingle();
     if(profileError){
      if(profileError.code==='23505'){
       const {data:existingProfile,error:existingError}=await db.from('agent_settings').select('id,display_name,enabled,integration_status,description,capabilities').eq('id',profile.id).maybeSingle();
       if(existingError)throw existingError;
       if(existingProfile)settings.set(existingProfile.id,existingProfile);
      }else throw profileError;
     }else if(createdProfile)settings.set(createdProfile.id,createdProfile);
     const target=settings.get(profile.id);
     if(target?.enabled&&target.integration_status==='ready'){
      const dynamicCutoff=new Date(Date.now()-24*60*60*1000).toISOString();
      const {data:recentDynamic,error:dynamicLookupError}=await db.from('ai_tasks').select('id')
       .eq('agent_name',profile.id).in('status',['queued','running','completed','failed','needs_approval'])
       .gte('created_at',dynamicCutoff).limit(1);
      if(dynamicLookupError)throw dynamicLookupError;
      if(!recentDynamic?.length){
       const {data:dynamicTask,error:dynamicTaskError}=await db.from('ai_tasks').insert({
        title:'CEO-created specialist: '+profile.display_name,
        command:'CEO PARENT TASK #'+task.id+' — '+profile.command,
        agent_name:profile.id,status:'queued'
       }).select('id').single();
       if(dynamicTaskError)throw dynamicTaskError;
       dynamicAgentProvisioning.push({agent:profile.id,task_id:dynamicTask.id,created:true});
      }else dynamicAgentProvisioning.push({agent:profile.id,existing_task_id:recentDynamic[0].id,created:false});
     }else dynamicAgentProvisioning.push({agent:profile.id,created:false,blocked:'disabled_or_not_ready'});
    }
    // Keep every enabled CEO-created dynamic role on a daily cadence, including future registry entries.
    for(const target of [...settings.values()].filter(item=>isDynamicAgentId(item.id))){
     if(!target.enabled||target.integration_status!=='ready')continue;
     const profile=DYNAMIC_AGENT_PROFILES.find(item=>item.id===target.id);
     const dynamicCutoff=new Date(Date.now()-24*60*60*1000).toISOString();
     const {data:recentDynamic,error:dynamicLookupError}=await db.from('ai_tasks').select('id')
      .eq('agent_name',target.id).in('status',['queued','running','completed','failed','needs_approval'])
      .gte('created_at',dynamicCutoff).limit(1);
     if(dynamicLookupError)throw dynamicLookupError;
     if(recentDynamic?.length)continue;
     const dynamicCommand=profile?.command||('Review current Veltora business evidence for the registered role: '+String(target.description||target.display_name||target.id));
     const {data:dynamicTask,error:dynamicTaskError}=await db.from('ai_tasks').insert({
      title:'CEO recurring specialist review: '+target.display_name,
      command:'CEO PARENT TASK #'+task.id+' — '+dynamicCommand,
      agent_name:target.id,status:'queued'
     }).select('id').single();
     if(dynamicTaskError)throw dynamicTaskError;
     dynamicAgentProvisioning.push({agent:target.id,task_id:dynamicTask.id,created:true,scheduled:'daily'});
    }
    if(dynamicAgentProvisioning.length){
     result+='\\n\\nCEO DYNAMIC AGENT REGISTRY — '+JSON.stringify(dynamicAgentProvisioning)+'.';
    }
    const delegationWorkflow=await runCeoDelegationWorkflow(String(task.command||''),[...settings.values()].map(agentSetting=>({agentId:agentSetting.id,enabled:agentSetting.enabled,integration_status:agentSetting.integration_status})));
    const delegationPlan=delegationWorkflow.readyPlan;
    const plannedDelegations=delegationWorkflow.plan;
    const delegated=[];
    for(const handoff of delegationPlan){
     const target=settings.get(handoff.agentId);
     if(!target||!target.enabled||target.integration_status!=='ready')continue;
     // A completed CEO handoff is still recent work. Deduplicate across all
     // task states for six hours so the hourly CEO cycle does not flood the
     // worker with identical specialist jobs after each quick completion.
     const cutoff=new Date(Date.now()-6*60*60*1000).toISOString();
     const {data:recentHandoff,error:handoffLookupError}=await db.from('ai_tasks')
      .select('id').eq('agent_name',handoff.agentId)
      .in('status',['queued','running','completed','failed','needs_approval']).gte('created_at',cutoff).limit(1);
     if(handoffLookupError)throw handoffLookupError;
     if(recentHandoff?.length)continue;
     const {data:createdHandoff,error:handoffInsertError}=await db.from('ai_tasks').insert({
      title:handoff.title,
      command:'CEO PARENT TASK #'+task.id+' — '+handoff.command,
      agent_name:handoff.agentId,status:'queued'
     }).select('id').single();
     if(handoffInsertError)throw handoffInsertError;
     delegated.push({agent:handoff.agentId,task_id:createdHandoff.id});
    }
    if(delegated.length){
     result+='\n\nCEO SPECIALIST DELEGATION — queued '+delegated.length+' task(s): '+delegated.map(item=>item.agent+' (#'+item.task_id+')').join(', ')+'. Each specialist runs through the existing worker, permissions and retry controls.';
    }else if(plannedDelegations.length){
     result+='\n\nCEO SPECIALIST DELEGATION — no new task queued: specialists are disabled/not ready or an equivalent task already exists within the last 6 hours.';
    }
   }else if(agentId==='product-research'||agentId==='catalog-ingestion-agent'){
    agent=agentId;
    let cjSync={status:'not_run',joined_advertisers:0,imported:0,images_saved:0,skipped:0,message:'Product ingestion is scheduled separately.'};
    let qualityHandoffId='';
    if(agentId==='catalog-ingestion-agent'){
     const cjAttempt=await runOptionalProviderTask(()=>syncJoinedCjDrafts(db));
     cjSync=cjAttempt.ok?cjAttempt.result:{status:'unavailable',joined_advertisers:0,imported:0,images_saved:0,skipped:0,message:'CJ sync was skipped because its saved connection is unavailable. Reconnect CJ from Admin.'};
     // Every successful feed refresh immediately queues the strict publication
     // gate. This closes the ingestion -> evidence -> quality -> publication loop
     // for future batches instead of waiting for the next hourly quality cycle.
     if(cjAttempt.ok&&['synced','refreshed','no_valid_products_imported'].includes(String(cjSync.status||''))){
      const qualityCutoff=new Date(Date.now()-10*60*1000).toISOString();
      const {data:activeQuality,error:qualityLookupError}=await db.from('ai_tasks')
       .select('id').eq('agent_name','product-quality-agent')
       .in('status',['queued','running','needs_approval']).gte('created_at',qualityCutoff).limit(1);
      if(qualityLookupError)throw qualityLookupError;
      if(!activeQuality?.length){
       const {data:qualityTask,error:qualityInsertError}=await db.from('ai_tasks').insert({
        title:'Post-ingestion product quality and auto-publication check',
        command:'Run the strict product publication gate immediately after the latest successful CJ feed and country-evidence refresh. Publish only records passing every existing gate; keep all others unpublished and report exact product IDs and reason codes. Never fabricate evidence or weaken checks.',
        agent_name:'product-quality-agent',status:'queued'
       }).select('id').single();
       if(qualityInsertError)throw qualityInsertError;
       qualityHandoffId=String(qualityTask.id);
      }else qualityHandoffId=String(activeQuality[0].id);
     }
    }
    let cjProspects={status:'not_run',saved_count:0,message:'Advertiser prospect discovery is scheduled separately.'};
    if(agentId==='product-research'){
     try { cjProspects=await discoverCjAdvertiserProspects(db); }
     catch(error) { cjProspects={status:'error',saved_count:0,message:String(error?.message||'CJ prospect discovery failed.').slice(0,220)}; }
    }
    const [productsResult,networksResult,partnersResult]=await Promise.all([
     db.from('products').select('id,title,description,category,image_url,affiliate_url,is_published,partner_name').limit(500),
     db.from('affiliate_network_accounts').select('display_name,status,enabled').order('display_name',{ascending:true}),
     db.from('affiliate_partners').select('name,program_status,active').eq('active',true).eq('program_status','approved').limit(100)
    ]);
    if(productsResult.error)throw productsResult.error;
    if(networksResult.error)throw networksResult.error;
    if(partnersResult.error)throw partnersResult.error;
    const products=productsResult.data||[],networks=networksResult.data||[],joinedPartners=partnersResult.data||[];
    const approved=networks.filter(n=>n.status==='approved'&&n.enabled===true);
    const joinedAdvertiserCount=agentId==='product-research'?joinedPartners.length:Number(cjSync.joined_advertisers||0);
    const joinedAdvertiserSamples=agentId==='product-research'?joinedPartners.slice(0,5).map(p=>({name:p.name,program_status:p.program_status})):cjSync.advertiser_samples||[];
    const published=products.filter(p=>p.is_published===true);
    const gaps=products.filter(p=>!p.description||!p.image_url||!p.category||!/^https:\/\//.test(p.affiliate_url||''));
    status=isProductResearchTaskFailure(agentId,cjSync.status,cjProspects.status)?'failed':'completed';
    result=[
     agentId==='product-research'?'PRODUCT RESEARCH REPORT — EXISTING CATALOG + LIVE CJ ADVERTISER DISCOVERY':'CATALOG INGESTION REPORT — EXISTING VELTORA DATA',
     'Products reviewed: '+products.length+'. Published: '+published.length+'. Approved and enabled affiliate networks: '+approved.length+'.',
     'CJ automatic sync: '+(agentId==='product-research'?'separate Catalog Ingestion Agent responsibility':cjSync.status)+'. Joined advertisers recorded in Veltora: '+joinedAdvertiserCount+'. New products imported: '+Number(cjSync.imported||0)+'. Images saved: '+Number(cjSync.images_saved||0)+'. Total currently published: '+published.length+'. Product Quality Agent separately auto-publishes only products that pass every server-side evidence check; ineligible products remain drafts. Skipped: '+Number(cjSync.skipped||0)+'.',
     'IMPORT STATUS: '+(agentId==='product-research'?'NOT APPLICABLE — this agent discovers advertiser prospects; product import is handled by Catalog Ingestion Agent.':(Number(cjSync.imported||0)>0?'REAL PRODUCT DRAFTS IMPORTED':(cjSync.status==='no_joined_advertisers'?'BLOCKED — no joined and active CJ advertiser programme':(cjSync.status==='relationship_unverified'?'BLOCKED — CJ advertiser relationship could not be verified':(cjSync.status==='pid_not_active_for_publisher'?'BLOCKED — supplied PID is not active for this CJ publisher':(cjSync.status==='pid_verification_failed'?'BLOCKED — CJ could not verify the supplied PID':(Number(cjSync.refreshed||0)>0?'NO NEW PRODUCTS — '+Number(cjSync.refreshed)+' existing provider product records were refreshed; duplicate rows were not created.':(cjSync.status==='no_valid_products_imported'?'BLOCKED — all returned candidates failed validation or were duplicates':'BLOCKED/NOT RUN — '+String(cjSync.status||'unknown')))))))))+'.',
     'CJ promotional property verification: '+JSON.stringify(agentId==='product-research'?{status:'verified_by_catalog_ingestion_agent',note:'See the latest Catalog Ingestion Agent report.'}:(cjSync.promotional_property||{status:cjSync.status,promotional_property_id:cjSync.promotional_property_id||null}))+'.',
     'CJ joined advertiser samples: '+JSON.stringify(joinedAdvertiserSamples)+'.',
     'CJ click URL diagnostics: '+JSON.stringify(cjSync.tracking_link_diagnostics||{})+'.',
     'CJ FEED RECONCILIATION: '+JSON.stringify({status:cjSync.feed_summary?.status||'not_returned',freshness_status:cjSync.feed_freshness?.freshness_status||cjSync.feed_summary?.freshness_status||'unknown',all_feed_count:cjSync.feed_summary?.all?.feed_count??null,shopping_feed_count:cjSync.feed_summary?.shopping?.feed_count??null,all_product_count:cjSync.feed_summary?.all?.product_count??null,shopping_product_count:cjSync.feed_summary?.shopping?.product_count??null,non_shopping_product_count:cjSync.feed_summary?.non_shopping_product_count??null,stale_feed_count:cjSync.feed_freshness?.stale_feed_count??cjSync.feed_summary?.stale_feed_count??null,feeds:cjSync.feed_freshness?.feeds||[],subscription_diagnostics:cjSync.feed_subscription_diagnostics||[]})+'.',
     'CJ FEED NEXT ACTION: '+(cjSync.status==='stale_feed_paused'?'Catalog import remains safely paused because CJ Shopping feed freshness is stale or unknown. Do not bypass the freshness gate. Owner must ask CJ/advertiser to refresh the feed or join another currently updated programme; retry on the next scheduled cycle.':'Use the feed reconciliation and subscription diagnostics above to decide whether a retry or provider-side action is needed.')+'.',
     'CJ country market evidence: '+JSON.stringify(agentId==='product-research'?{status:'maintained_by_catalog_ingestion_agent',note:'See the latest Catalog Ingestion Agent report.'}:(cjSync.market_evidence||{}))+'.',
     'Post-ingestion Product Quality handoff: '+(agentId==='product-research'?'not applicable — product-research does not run the catalog feed.':(qualityHandoffId?'queued/active task #'+qualityHandoffId:'not queued (feed refresh did not complete or no handoff was required)'))+'.',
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
    const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||'https://veltora-global.vercel.app';
    const technical=await runTechnicalSeoAudit(siteUrl);
    const googleReport=await getAgentAnalytics(db);
    const searchRows=googleReport.searchConsole?.rows||[];
    const searchOpportunities=searchRows.filter(row=>row.impressions>0&&row.clicks===0).slice(0,12);
    const topSearchRows=searchRows.slice(0,12);
    status='completed';
    const missingCategory=published.filter(p=>!String(p.category||'').trim());
    const seoPriority=published.filter(p=>String(p.description||'').trim().length<80||!String(p.category||'').trim()).slice(0,10).map(p=>({id:p.id,title:p.title||'Untitled',descriptionLength:String(p.description||'').trim().length,categoryMissing:!String(p.category||'').trim()}));
    result=[
     technical.report,
     'Published products checked: '+published.length+'.',
     'Missing titles: '+missingTitle.length+'. Missing/short descriptions (<80 characters): '+missingDescription.length+'. Missing categories: '+missingCategory.length+'. Missing HTTPS images: '+missingImage.length+'. Missing HTTPS affiliate links: '+missingLink.length+'.',
     'PRIORITIZED ON-PAGE SEO FIX QUEUE (read-only recommendations): '+JSON.stringify(seoPriority)+'.',
     'SEARCH CONSOLE READ-ONLY STATUS: '+googleReport.status+'. Missing configuration: '+(googleReport.missing||[]).join(', ')+'. Errors: '+(googleReport.errors||[]).join('; ')+'.',
     'Top measured Search Console query/page/country rows: '+JSON.stringify(topSearchRows)+'.',
     'High-impression queries with zero clicks (opportunities to inspect title/snippet match): '+JSON.stringify(searchOpportunities)+'.',
     'Recommended next actions: improve short product descriptions using only provider facts; add useful FAQs that answer real product questions; ensure each category page links to relevant product pages; add descriptive image alt text; validate sitemap coverage and structured data. Keyword ideas must not be represented as search-volume data without Search Console evidence.',
     'No metadata, product, publishing or site settings were changed.'
    ].join('\\n');
   }else if(agentId==='content-agent'){
    agent='content-agent';
    const {data:products,error:productError}=await db.from('products')
     .select('id,title,description,category,affiliate_url,partner_name')
     .eq('is_published',true).order('created_at',{ascending:false}).limit(100);
    if(productError)throw productError;
    const draft=buildFactualContentDraft(products||[],{limit:8});
    status='completed';
    result='CONTENT AGENT — FACTUAL PRODUCT DRAFTS FOR OWNER REVIEW\n'
     +'Products reviewed: '+draft.reviewed+'. Eligible with complete source facts: '+draft.eligible+'. Drafts prepared: '+draft.drafted+'. Skipped: '+draft.skipped+'.\n\n'
     +(draft.drafted?draft.text:'No published products had sufficient title, description, category, merchant and HTTPS affiliate destination facts. No content was invented.')
     +'\n\nDrafts only. No website or external account was changed or published.';
   }else if(agentId==='security-auditor'){
    agent='security-auditor';
    const audit=await runPassiveSecurityAudit();
    // Read-only inventory of public-schema table RLS and ACL metadata.
    // The RPC exposes table names and privilege booleans only; never row data.
    let databaseAudit={status:'unavailable',message:'Database policy inventory is not available.'};
    try{
     const {data:inventory,error:inventoryError}=await db.rpc('security_rls_inventory');
     if(inventoryError)throw inventoryError;
     databaseAudit=inventory||{status:'empty'};
    }catch(error){
     databaseAudit={status:'error',message:String(error?.message||'Database policy inventory failed.').slice(0,180)};
    }
    // Storage metadata inventory is read-only: bucket configuration, storage.objects
    // RLS/ACL flags and policy names/roles/commands only. No objects or file contents.
    let storageAudit={status:'unavailable',message:'Storage metadata inventory is not available.'};
    try{
     const {data:storageInventory,error:storageError}=await db.rpc('security_storage_inventory');
     if(storageError)throw storageError;
     const raw=storageInventory||{};
     const safeName=value=>/^[a-z0-9][a-z0-9._-]{0,62}$/i.test(String(value||''))?String(value):null;
     storageAudit={
      status:raw.status==='completed'?'completed':'unavailable',
      bucket_count:Number.isInteger(Number(raw.bucket_count))?Number(raw.bucket_count):0,
      buckets:(Array.isArray(raw.buckets)?raw.buckets:[]).slice(0,50).map(item=>({name:safeName(item?.name),public:item?.public===true})).filter(item=>item.name),
      public_buckets:(Array.isArray(raw.public_buckets)?raw.public_buckets:[]).map(safeName).filter(Boolean).slice(0,50),
      storage_policy_count:Number.isInteger(Number(raw.storage_policy_count))?Number(raw.storage_policy_count):0,
      storage_policies:(Array.isArray(raw.storage_policies)?raw.storage_policies:[]).slice(0,50).map(item=>({
       name:safeName(item?.name),
       roles:Array.isArray(item?.roles)?item.roles.map(String).filter(role=>/^[a-z_]{1,32}$/i.test(role)).slice(0,10):[],
       command:['ALL','SELECT','INSERT','UPDATE','DELETE'].includes(String(item?.command))?String(item.command):'UNKNOWN'
      })).filter(item=>item.name),
      storage_objects_rls_enabled:raw.storage_objects_rls_enabled===true,
      storage_objects_public_grant:raw.storage_objects_public_grant===true,
      storage_objects_anon_grant:raw.storage_objects_anon_grant===true,
      storage_objects_authenticated_grant:raw.storage_objects_authenticated_grant===true,
      storage_objects_unprotected_public_access:raw.storage_objects_unprotected_public_access===true
     };
    }catch(error){
     storageAudit={status:'error',message:String(error?.message||'Storage metadata inventory failed.').slice(0,180)};
    }
    let functionAudit={status:'unavailable',message:'SECURITY DEFINER function metadata inventory is not available.'};
    try{
     const {data:functionInventory,error:functionError}=await db.rpc('security_function_inventory');
     if(functionError)throw functionError;
     const raw=functionInventory||{};
     functionAudit={
      status:raw.status==='completed'?'completed':'unavailable',
      security_definer_count:Number.isInteger(Number(raw.security_definer_count))?Number(raw.security_definer_count):0,
      browser_role_executable_count:Number.isInteger(Number(raw.browser_role_executable_count))?Number(raw.browser_role_executable_count):0,
      executable_without_safe_search_path:Number.isInteger(Number(raw.executable_without_safe_search_path))?Number(raw.executable_without_safe_search_path):0,
      exposed_security_definer_functions:(Array.isArray(raw.exposed_security_definer_functions)?raw.exposed_security_definer_functions:[]).slice(0,50).map(item=>({
       function:/^[a-z0-9_]{1,63}$/i.test(String(item?.function||''))?String(item.function):null,
       public_execute:item?.public_execute===true,
       anon_execute:item?.anon_execute===true,
       authenticated_execute:item?.authenticated_execute===true,
       safe_search_path:item?.safe_search_path===true
      })).filter(item=>item.function)
     };
    }catch(error){
     functionAudit={status:'error',message:String(error?.message||'SECURITY DEFINER function metadata inventory failed.').slice(0,180)};
    }
    const adminSessionAudit=getAdminSessionSecurityMetadata();
    const findings=[...(audit.findings||[])];
    const unprotectedTables=Array.isArray(databaseAudit.unprotected_public_tables)
     ?databaseAudit.unprotected_public_tables.filter(name=>/^[a-z0-9_]{1,63}$/.test(String(name))).slice(0,20)
     :[];
    if(unprotectedTables.length)findings.push({
     id:'database_public_access_without_rls',severity:'medium',tables:unprotectedTables
    });
    if(storageAudit.storage_objects_unprotected_public_access)findings.push({
     id:'storage_objects_public_access_without_rls',severity:'medium'
    });
    const unsafeFunctionNames=functionAudit.exposed_security_definer_functions
     .filter(item=>(item.public_execute||item.anon_execute||item.authenticated_execute)&&!item.safe_search_path)
     .map(item=>item.function).filter(Boolean).slice(0,20);
    if(unsafeFunctionNames.length)findings.push({
     id:'security_definer_function_public_execute_without_safe_search_path',severity:'medium',functions:unsafeFunctionNames
    });
    if(adminSessionAudit.server_side_revocation===false)findings.push({
     id:'admin_session_no_server_side_revocation',severity:'low'
    });
    const limitations=(audit.limitations||[]).filter(item=>!String(item).includes('does not inspect authentication, database RLS, storage, source code, or third-party systems.'));
    if(databaseAudit.status==='completed'){
     limitations.push('Database inspection is limited to public-schema table RLS/ACL metadata; no application rows or policy expressions were read.');
    }else{
     limitations.push('Database RLS/ACL metadata inventory was unavailable in this run and remains unverified.');
    }
    if(storageAudit.status==='completed'){
     limitations.push('Storage inspection is limited to bucket settings and storage.objects RLS/ACL plus policy names, roles and commands; no object rows or file contents were read.');
    }else{
     limitations.push('Storage bucket and policy metadata inventory was unavailable in this run and remains unverified.');
    }
    if(functionAudit.status==='completed'){
     limitations.push('SECURITY DEFINER inspection is limited to public-schema function names, execution grants and safe search_path metadata; function bodies and application data were not read.');
    }else{
     limitations.push('SECURITY DEFINER function metadata inventory was unavailable in this run and remains unverified.');
    }
    limitations.push('Admin authentication was reviewed as code-owned session-design metadata only. No login attempts, tokens, cookies, Supabase Auth session rows or visitor data were accessed; live auth flows and third-party systems were not tested.');
    limitations.push('Source-code vulnerability scanning, active penetration testing and third-party systems were not tested.');
    const completeAudit={...audit,databaseAudit,storageAudit,functionAudit,adminSessionAudit,findings,limitations};
    const reviewRequest=buildSecurityReviewRequest(completeAudit,{taskId:task.id});
    if(reviewRequest){
     const {error:reviewError}=await db.from('agent_approval_requests').upsert({
      task_id:task.id,agent_name:'security-auditor',action_type:'security_finding_developer_review',
      title:reviewRequest.title,explanation:reviewRequest.explanation,risk_level:reviewRequest.riskLevel,
      requested_payload:reviewRequest.payload,status:'pending'
     },{onConflict:'task_id',ignoreDuplicates:true});
     if(reviewError)throw reviewError;
    }
    status='completed';
    result='VELTORA PASSIVE SECURITY BASELINE — READ ONLY\\n\\n'+JSON.stringify(completeAudit,null,2)+'\\n\\n'+(reviewRequest?'A private owner-review handoff was saved in agent_approval_requests. Developer remediation is not automated or authorized yet.':'No allowlisted security findings requiring owner review were detected.')+'\\n\\nNo remediation, blocking, account changes, visitor-data access or secret operations were performed. This is a bounded passive baseline, not a penetration test.';
   }
   else if(isDynamicAgentId(agentId)&&control?.enabled&&control.integration_status==='ready'){
    agent=agentId;
    const since30=new Date(Date.now()-30*24*60*60*1000).toISOString();
    const [productResult,marketRows,networkResult,clickResult,conversionResult,taskResult]=await Promise.all([
     db.from('products').select('id,title,category,is_published,affiliate_url').limit(1500),
     fetchAllRows((from,to)=>db.from('product_market_availability')
      .select('product_id,country_code,availability_status,verified_at,expires_at,stock_status').range(from,to),{pageSize:1000,maxRows:15000}),
     db.from('affiliate_network_accounts').select('network_key,status,enabled,display_name'),
     db.from('affiliate_clicks').select('id',{count:'exact',head:true}).gte('clicked_at',since30),
     db.from('affiliate_conversions').select('status,commission_amount,currency').gte('occurred_at',since30).limit(1000),
     db.from('ai_tasks').select('agent_name,status').gte('created_at',since30).limit(2000)
    ]);
    const failed=[productResult,networkResult,clickResult,conversionResult,taskResult].find(item=>item.error);
    if(failed)throw failed.error;
    const rows=productResult.data||[];
    const published=rows.filter(item=>item.is_published===true);
    const categories={};
    for(const item of published){const key=String(item.category||'Uncategorized');categories[key]=(categories[key]||0)+1;}
    const nowMs=Date.now();
    const currentMarketRows=marketRows.filter(item=>item.verified_at&&(!item.expires_at||new Date(item.expires_at).getTime()>nowMs));
    const evidence={
     window_days:30,
     catalog:{total_returned:rows.length,published:published.length,drafts:rows.length-published.length,published_category_counts:categories,
      products_with_current_market_evidence:new Set(currentMarketRows.map(item=>item.product_id)).size,
      current_market_evidence_rows:currentMarketRows.length,
      verified_country_count:new Set(currentMarketRows.map(item=>String(item.country_code||'').toUpperCase()).filter(Boolean)).size,
      verified_country_codes:[...new Set(currentMarketRows.map(item=>String(item.country_code||'').toUpperCase()).filter(Boolean))].slice(0,80),
      availability_status_counts:currentMarketRows.reduce((acc,item)=>{const key=String(item.availability_status||'unknown');acc[key]=(acc[key]||0)+1;return acc;},{})},
     affiliate_networks:(networkResult.data||[]).map(item=>({network:item.network_key||item.display_name,status:item.status,enabled:item.enabled})),
     outbound_clicks_30d:clickResult.count||0,
     conversion_records_30d:(conversionResult.data||[]).length,
     conversion_status_counts:(conversionResult.data||[]).reduce((acc,item)=>{const key=String(item.status||'unknown');acc[key]=(acc[key]||0)+1;return acc;},{}),
     agent_task_status_30d:(taskResult.data||[]).reduce((acc,item)=>{const key=String(item.agent_name||'unknown')+':'+String(item.status||'unknown');acc[key]=(acc[key]||0)+1;return acc;},{})
    };
    const messages=buildDynamicAgentMessages(control,String(task.command||''),evidence);
    const ai=await generateTextWithFreeFallback(messages,{maxTokens:1000,timeoutMs:18000});
    result=ai?.text
     ?'DYNAMIC SPECIALIST EXECUTION — '+ai.provider+' ('+ai.model+').\\n\\n'+ai.text+'\\n\\nEvidence snapshot: '+JSON.stringify(evidence)
     :buildDynamicAgentFallback(control,String(task.command||''),evidence);
    status='completed';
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
       : 'এই কাজটি চালানোর আগে এজেন্টের প্রয়োজনীয় সংযোগ বা মালিকের অনুমতি দরকার। নিচে এজেন্টের দেওয়া বিস্তারিত কারণ দেওয়া হলো।\n\n'+String(result||'কোনো অতিরিক্ত বিবরণ পাওয়া যায়নি।')).slice(0,4000),
     risk_level:mentionsSocialPlatform?'high':'medium',
     requested_payload:{task_id:task.id,agent_name:agent,command:String(task.command||'').slice(0,2000)},
     status:'pending'
    },{onConflict:'task_id',ignoreDuplicates:true});
    if(approvalError)throw approvalError;
   }
   // Agent branches may report a provider failure as a result instead of throwing.
   // Route those failures through the same bounded retry policy as unexpected worker errors.
   const disposition=status==='failed'
    ?failureDisposition(activeAttemptCount,activeMaxAttempts)
    :{status,nextRetryAt:null,exhausted:false};
   const finalStatus=disposition.status;
   const finalResult=status==='failed'
    ?(disposition.exhausted
      ?'Retry limit reached after '+activeAttemptCount+' attempt(s). Manual review required. '+result
      :'Agent-reported failure; retry '+activeAttemptCount+'/'+activeMaxAttempts+' scheduled for '+disposition.nextRetryAt+'. '+result)
    :result;
   const {error:finishError}=await db.from('ai_tasks').update({
    agent_name:agent,status:finalStatus,result:finalResult,locked_at:null,
    next_retry_at:disposition.nextRetryAt,last_error:status==='failed'?String(result||'Agent reported failure.').slice(0,300):'',
    updated_at:new Date().toISOString()
   }).eq('id',task.id).eq('status','running');
   if(finishError)throw finishError;
   activeTaskId=null;
   if(finalStatus==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:finalResult.slice(0,4000)});
   results.push({id:task.id,agent,status:finalStatus,result:finalResult});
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
