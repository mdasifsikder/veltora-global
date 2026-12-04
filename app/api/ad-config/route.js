import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const {data,error}=await adminDb().from('site_settings').select('value').eq('key','adsense').maybeSingle();
  if(error)return NextResponse.json({enabled:false});
  const value=data?.value||{};
  const validClient=/^ca-pub-[0-9]{10,24}$/.test(String(value.client_id||''));
  const validSlot=/^[0-9]{5,20}$/.test(String(value.slot_id||''));
  return NextResponse.json({enabled:value.enabled===true&&validClient&&validSlot,client_id:validClient?value.client_id:'',slot_id:validSlot?value.slot_id:''},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({enabled:false},{headers:{'Cache-Control':'no-store'}});}
}
