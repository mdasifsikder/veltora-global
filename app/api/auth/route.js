import { NextResponse } from 'next/server';
import { adminCookieName, createAdminSession, verifyAdminSession, safeEqual } from '../../../lib/server-admin';
export const runtime='nodejs';
export async function GET(req){return NextResponse.json({authenticated:verifyAdminSession(req.cookies.get(adminCookieName())?.value)});}
export async function POST(req){
 try{
  const {password}=await req.json(),configured=process.env.ADMIN_SECRET_PASSWORD;
  if(!configured)return NextResponse.json({error:'Admin password is not configured.'},{status:503});
  if(!safeEqual(password,configured))return NextResponse.json({error:'Invalid credentials.'},{status:401});
  const session=createAdminSession(),response=NextResponse.json({ok:true});
  response.cookies.set(adminCookieName(),session.value,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:session.maxAge});
  return response;
 }catch(e){return NextResponse.json({error:e.message||'Authentication unavailable.'},{status:503});}
}
export async function DELETE(){const r=NextResponse.json({ok:true});r.cookies.set(adminCookieName(),'',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:0});return r;}
