import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWascoAdmin } from "@/lib/saas/admin";
export async function POST(request:Request){const s=await createClient();const{data}=await s.auth.getUser();if(!data.user||!isWascoAdmin(data.user.email))return NextResponse.json({error:"Acces interzis."},{status:403});const admin=createAdminClient();if(!admin)return NextResponse.json({error:"Service role indisponibil."},{status:503});const body=await request.json();const status=String(body.status??"");if(!["completed","rejected","in_progress"].includes(status))return NextResponse.json({error:"Status invalid."},{status:400});const{error}=await admin.from("data_requests").update({status,processed_at:new Date().toISOString(),processed_by:data.user.id}).eq("id",String(body.requestId??""));return error?NextResponse.json({error:error.message},{status:400}):NextResponse.json({ok:true});}
