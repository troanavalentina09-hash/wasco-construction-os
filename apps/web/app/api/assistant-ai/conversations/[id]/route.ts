import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const{id}=await params;const s=await createClient();const{data:a}=await s.auth.getUser();if(!a.user)return NextResponse.json({error:"Neautorizat."},{status:401});
  const{data:m}=await s.from("company_members").select("company_id").eq("user_id",a.user.id).eq("is_active",true).maybeSingle();if(!m)return NextResponse.json({error:"Companie indisponibilă."},{status:403});
  const{data:c}=await s.from("ai_conversations").select("id,project_id,title,updated_at").eq("id",id).eq("company_id",m.company_id).eq("created_by",a.user.id).maybeSingle();if(!c)return NextResponse.json({error:"Conversație inexistentă."},{status:404});
  const[{data:messages},{data:proposals}]=await Promise.all([s.from("ai_messages").select("id,role,content,citations,tool_summary,created_at").eq("conversation_id",id).order("created_at",{ascending:true}).limit(500),s.from("ai_action_proposals").select("id,response_message_id,action_type,title,rationale,risk_level,status,payload,project_id,created_at").eq("conversation_id",id).eq("company_id",m.company_id).order("created_at",{ascending:true}).limit(200)]);
  return NextResponse.json({conversation:c,messages:messages??[],proposals:proposals??[]});
}
