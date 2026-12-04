import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import { adminDb } from '../../../lib/server-admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(_req,{params}){
 const id=Number(params.id);
 if(!Number.isSafeInteger(id)||id<=0)return NextResponse.json({error:'Invalid product.'},{status:400});
 const {data,error}=await supabase.from('products').select('id,title,affiliate_url,partner_name,is_published').eq('id',id).eq('is_published',true).single();
 if(error||!data||!/^https:\/\//i.test(data.affiliate_url||''))return NextResponse.json({error:'Product link is unavailable.'},{status:404});
 try{
  const db=adminDb();const host=new URL(data.affiliate_url).hostname;
  await db.from('affiliate_clicks').insert({product_id:data.id,product_title:data.title,partner_name:data.partner_name||'',destination_host:host});
 }catch{}
 return NextResponse.redirect(data.affiliate_url,302);
}
