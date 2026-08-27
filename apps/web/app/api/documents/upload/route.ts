import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

const BLOCKED_EXT = new Set(["exe","com","bat","cmd","ps1","vbs","js","jse","wsf","scr","msi","dll","jar","hta","lnk"]);
const QUARANTINE_EXT = new Set(["docm","xlsm","pptm","xlam"]);
function extension(name:string){return name.toLowerCase().split(".").pop()||""}
function safeName(name:string){return name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-180)||"file"}
function suspiciousMagic(buf:Buffer){const head=buf.subarray(0,4);return head.length>=2&&head[0]===0x4d&&head[1]===0x5a}

export async function POST(request:Request){
  const supabase=await createClient(); const {data:authData}=await supabase.auth.getUser(); const user=authData.user;
  if(!user)return NextResponse.json({error:"Neautorizat."},{status:401});
  const {data:membership}=await supabase.from("company_members").select("company_id").eq("user_id",user.id).eq("is_active",true).maybeSingle();
  if(!membership)return NextResponse.json({error:"Compania activă nu a fost găsită."},{status:403});
  const limit=await enforceRateLimit(supabase,`upload:${membership.company_id}:${user.id}`,30,60); if(!limit.allowed)return NextResponse.json({error:"Prea multe uploaduri. Reîncearcă în aproximativ un minut."},{status:429});
  const form=await request.formData(); const file=form.get("file"); if(!(file instanceof File))return NextResponse.json({error:"Fișierul lipsește."},{status:400});
  if(file.size<=0||file.size>80*1024*1024)return NextResponse.json({error:"Fișierul trebuie să aibă între 1 byte și 80 MB."},{status:413});
  const ext=extension(file.name); if(BLOCKED_EXT.has(ext))return NextResponse.json({error:`Tip de fișier blocat din motive de securitate: .${ext}`},{status:415});
  const buffer=Buffer.from(await file.arrayBuffer()); if(suspiciousMagic(buffer))return NextResponse.json({error:"Fișier executabil detectat și blocat."},{status:415});
  const sha256=createHash("sha256").update(buffer).digest("hex"); let quarantined=QUARANTINE_EXT.has(ext); let scanStatus=quarantined?"quarantined":"heuristic_clean"; let scanProvider="wasco_heuristic"; let scanResult=quarantined?"Format Office cu macro: necesită scanare antivirus externă înainte de utilizare.":"Extensie și magic bytes verificate; niciun executabil direct detectat.";
  const scanUrl=process.env.WASCO_MALWARE_SCAN_URL; const scanSecret=process.env.WASCO_MALWARE_SCAN_SECRET;
  if(scanUrl){try{const fd=new FormData();fd.append("file",new Blob([buffer],{type:file.type||"application/octet-stream"}),file.name);const r=await fetch(scanUrl,{method:"POST",headers:scanSecret?{Authorization:`Bearer ${scanSecret}`}:{},body:fd,signal:AbortSignal.timeout(20000)});if(r.ok){const data=await r.json() as {clean?:boolean;status?:string;result?:string};quarantined=data.clean===false;scanStatus=data.clean===true?"clean":data.clean===false?"infected":"unknown";scanProvider="external";scanResult=data.result||data.status||scanStatus;}else{quarantined=true;scanStatus="scan_failed";scanProvider="external";scanResult=`Scanner HTTP ${r.status}`;}}catch(e){quarantined=true;scanStatus="scan_failed";scanProvider="external";scanResult=e instanceof Error?e.message:"Scanner indisponibil";}}
  const name=safeName(file.name); const path=`${membership.company_id}/${new Date().toISOString().slice(0,7)}/${Date.now()}-${crypto.randomUUID().slice(0,8)}-${name}`;
  const {error}=await supabase.storage.from("documents").upload(path,buffer,{contentType:file.type||"application/octet-stream",upsert:false}); if(error)return NextResponse.json({error:error.message},{status:400});
  return NextResponse.json({path,fileName:file.name,fileSize:file.size,mimeType:file.type||"application/octet-stream",sha256,scanStatus,scanProvider,scanResult,quarantined});
}
