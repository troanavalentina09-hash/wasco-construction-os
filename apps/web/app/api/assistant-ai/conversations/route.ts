import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request:Request){
  const s=await createClient();const{data:a}=await s.auth.getUser();if(!a.user)return NextResponse.json({error:"Neautorizat."},{status:401});
  const{data:m}=await s.from("company_members").select("company_id").eq("user_id",a.user.id).eq("is_active",true).maybeSingle();if(!m)return NextResponse.json({error:"Companie indisponibilă."},{status:403});
  const u=new URL(request.url);const projectId=u.searchParams.get("projectId");
  let q=s.from("ai_conversations").select("id,project_id,title,updated_at,created_at").eq("company_id",m.company_id).eq("created_by",a.user.id).order("updated_at",{ascending:false}).limit(40);
  if(projectId)q=q.eq("project_id",projectId);
  const{data,error}=await q;if(error)return NextResponse.json({error:error.message},{status:400});return NextResponse.json({conversations:data??[]});
}
