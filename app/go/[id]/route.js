import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import { adminDb } from '../../../lib/server-admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(_req,{params}){
 const {id:routeId}=await params;
 const id=String(routeId||'');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return NextResponse.json({error:'Invalid product.'},{status:400});
 const {data,error}=await supabase.from('products').select('id,title,affiliate_url,partner_name,is_published').eq('id',id).eq('is_published',true).single();
 if(error||!data||!/^https:\/\//i.test(data.affiliate_url||''))return NextResponse.json({error:'Product link is unavailable.'},{status:404});
 try{
  const db=adminDb(),host=new URL(data.affiliate_url).hostname;
  await db.from('affiliate_clicks').insert({product_id:data.id,product_title:data.title,partner_name:data.partner_name||'',destination_host:host});
 }catch{}
 return NextResponse.redirect(data.affiliate_url,302);
}
