import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

function authorized(request: Request) {
  const configured=process.env.WASCO_EVENT_BUS_SECRET; const provided=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"")||request.headers.get("x-wasco-integration-secret");
  return Boolean(configured&&provided&&configured===provided);
}

export async function GET(request: Request) {
  if(!authorized(request))return NextResponse.json({error:"Event bus neautorizat."},{status:401}); const admin=createAdminClient(); if(!admin)return NextResponse.json({error:"SUPABASE_SERVICE_ROLE_KEY lipsește."},{status:503});
  const url=new URL(request.url); const companyId=url.searchParams.get("companyId"); const projectId=url.searchParams.get("projectId"); const limit=Math.min(200,Math.max(1,Number(url.searchParams.get("limit")||50))); if(!companyId)return NextResponse.json({error:"companyId este obligatoriu."},{status:400});
  let query=admin.from("integration_events").select("id,company_id,project_id,event_type,external_id,payload,created_at").eq("source","wasco").eq("status","pending").eq("company_id",companyId).order("created_at",{ascending:true}).limit(limit); if(projectId)query=query.eq("project_id",projectId); const {data,error}=await query; if(error)return NextResponse.json({error:error.message},{status:400}); return NextResponse.json({events:data??[],count:data?.length??0});
}

export async function POST(request: Request) {
  if(!authorized(request))return NextResponse.json({error:"Event bus neautorizat."},{status:401}); const admin=createAdminClient(); if(!admin)return NextResponse.json({error:"SUPABASE_SERVICE_ROLE_KEY lipsește."},{status:503});
  const body=(await request.json().catch(()=>({}))) as {companyId?:string;eventIds?:string[]}; const ids=Array.from(new Set((body.eventIds??[]).filter(Boolean))).slice(0,500); if(!body.companyId||!ids.length)return NextResponse.json({error:"companyId și eventIds sunt obligatorii."},{status:400});
  const {data,error}=await admin.from("integration_events").update({status:"processed",processed_at:new Date().toISOString()}).eq("source","wasco").eq("company_id",body.companyId).in("id",ids).select("id"); if(error)return NextResponse.json({error:error.message},{status:400}); return NextResponse.json({ok:true,acknowledged:data?.length??0});
}
