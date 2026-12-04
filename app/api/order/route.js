import { NextResponse } from 'next/server';
export async function POST(){
 return NextResponse.json({error:'Veltora is an affiliate discovery platform. Purchases, checkout and payments must be completed directly with the seller.'},{status:410});
}
