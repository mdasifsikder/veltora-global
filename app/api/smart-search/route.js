import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
export async function POST(req){
 try{
  const body=await req.json().catch(()=>({}));
  if(body.imageBase64)return NextResponse.json({error:'Image matching is not enabled yet. Only verified catalog products are shown.'},{status:501});
  const term=String(body.query||'').trim().slice(0,100);
  if(!term)return NextResponse.json({products:[]});
  const safe=term.replace(/[%,()]/g,' ').trim();
  const {data,error}=await supabase.from('products').select('id,title,description,category,image_url,affiliate_url,partner_name,is_published').eq('is_published',true).ilike('title',`%${safe}%`).limit(30);
  if(error)return NextResponse.json({error:'Catalog search unavailable.'},{status:503});
  return NextResponse.json({products:(data||[]).filter(p=>p.affiliate_url&&/^https:\/\//i.test(p.affiliate_url))});
 }catch{return NextResponse.json({error:'Search failed.'},{status:500});}
}
