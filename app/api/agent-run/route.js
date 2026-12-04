import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb, safeEqual } from '../../../lib/server-admin';
export const runtime='nodejs';
function authorized(req){
 const token=cookies().get(adminCookieName())?.value;
 if(verifyAdminSession(token))return true;
 const secret=process.env.CRON_SECRET,auth=req.headers.get('authorization')||'';
 return !!secret&&safeEqual(auth,`Bearer ${secret}`);
}
export async function GET(){return NextResponse.json({error:'Use POST to run queued tasks.'},{status:405});}
export async function POST(req){
 if(!authorized(req))return NextResponse.json({error:'Unauthorized'},{status:401});
 try{
  const db=adminDb();
  const {data:tasks,error}=await db.from('ai_tasks').select('*').eq('status','queued').order('created_at',{ascending:true}).limit(5);
  if(error)throw error;
  const {data:agentSettings,error:settingsError}=await db.from('agent_settings').select('id,display_name,enabled,integration_status');
  if(settingsError)throw settingsError;
  const settings=new Map((agentSettings||[]).map(agent=>[agent.id,agent]));
  const results=[];
  for(const task of tasks||[]){
   await db.from('ai_tasks').update({status:'running',updated_at:new Date().toISOString()}).eq('id',task.id);
   const command=String(task.command||'').toLowerCase();
   let agent='ceo',status='needs_approval',result='This command needs a configured specialist or owner approval. No changes were made.';
   let agentId='ceo-orchestrator';
   if(/affiliate|tracking link|deep link|link audit|link check/.test(command))agentId='affiliate-auditor';
   else if(/catalog|product inventory|product report/.test(command))agentId='catalog-manager';
   else if(/click|traffic|analytics|performance report/.test(command))agentId='analytics-agent';
   else if(/security|permission|privacy|rls/.test(command))agentId='security-auditor';
   const control=settings.get(agentId);
   if(!control||!control.enabled||control.integration_status!=='ready'){
    agent=control?.id||agentId;
    status='needs_approval';
    result=`${control?.display_name||agentId} is disabled or not integration-ready in Admin > AI Agent Management. The task was not executed.`;
   }else if(/affiliate|tracking link|deep link|link audit|link check/.test(command)){
    agent='affiliate-auditor';
    const {data:products,error:e}=await db.from('products').select('id,title,affiliate_url,is_published').limit(1000);if(e)throw e;
    const invalid=(products||[]).filter(p=>!/^https:\/\//i.test(p.affiliate_url||''));
    const drafts=(products||[]).filter(p=>p.is_published===false);
    status='completed';result=`Affiliate link audit complete. Products checked: ${products?.length||0}. HTTPS affiliate links: ${(products||[]).length-invalid.length}. Invalid or missing links: ${invalid.length}. Draft products: ${drafts.length}. No product records were changed.`;
   }else if(/catalog|product inventory|product report/.test(command)){
    agent='catalog-manager';const {data:p,error:e}=await db.from('products').select('id,is_published');if(e)throw e;
    const total=p?.length||0,published=(p||[]).filter(x=>x.is_published===true).length;status='completed';result=`Catalog report complete. Total products: ${total}. Published: ${published}. Draft: ${total-published}. Read-only report; no records changed.`;
   }else if(/click|traffic|analytics|performance report/.test(command)){
    agent='analytics-agent';const {data:c,error:e}=await db.from('affiliate_clicks').select('id,clicked_at');if(e)throw e;
    status='completed';result=`Affiliate click report complete. Recorded outbound clicks: ${c?.length||0}. Approved conversions and commission income are not available unless imported from the affiliate network.`;
   }else if(/security|permission|privacy|rls/.test(command)){
    agent='security-auditor';status='needs_approval';result='Security review requires a separate verified database-policy inspection. No settings were changed.';
   }
   await db.from('ai_tasks').update({agent_name:agent,status,result,updated_at:new Date().toISOString()}).eq('id',task.id);
   if(status==='completed')await db.from('agent_logs').insert({agent_name:agent,action_summary:result});
   results.push({id:task.id,agent,status,result});
  }
  return NextResponse.json({ok:true,processed:results.length,results});
 }catch(e){return NextResponse.json({error:e.message||'Worker failed.'},{status:500});}
}
