import { NextResponse } from "next/server";
import { VCAD_VERSION, cadFormat, getVcadRequestContext, projectBelongsToCompany } from "@/lib/vcad/server";
type CreateJobRequest={projectId?:string;storagePath?:string;fileName?:string;fileSize?:number;revision?:string;mainEntry?:string|null;drawingUnit?:string|null};
export async function POST(request:Request){
  const {supabase,user,companyId}=await getVcadRequestContext(request); if(!user)return NextResponse.json({error:"Neautorizat."},{status:401}); if(!companyId)return NextResponse.json({error:"Compania activă nu a fost găsită."},{status:403});
  const body=(await request.json().catch(()=>({}))) as CreateJobRequest; const projectId=String(body.projectId??""); const storagePath=String(body.storagePath??""); const fileName=String(body.fileName??""); const sourceFormat=cadFormat(fileName);
  if(!projectId||!storagePath||!fileName||!sourceFormat)return NextResponse.json({error:"projectId, storagePath și un fișier DWG/DXF/ZIP sunt obligatorii."},{status:400});
  if(!storagePath.startsWith(`${companyId}/${projectId}/cad/`))return NextResponse.json({error:"Calea fișierului CAD nu aparține proiectului selectat."},{status:403});
  if(!(await projectBelongsToCompany(supabase,projectId,companyId)))return NextResponse.json({error:"Proiectul nu aparține companiei active."},{status:403});
  const {data:drawing,error:drawingError}=await supabase.from("cad_drawings").insert({company_id:companyId,project_id:projectId,file_name:fileName,storage_path:storagePath,source_kind:sourceFormat==="zip"?"bundle":"drawing",source_format:sourceFormat,main_entry:body.mainEntry||null,file_size:Number.isFinite(Number(body.fileSize))?Number(body.fileSize):null,revision:body.revision?.trim()||"0",status:"queued",metadata:body.drawingUnit?{drawingUnit:body.drawingUnit}:{},created_by:user.id}).select("id").single();
  if(drawingError||!drawing)return NextResponse.json({error:drawingError?.message||"Desenul CAD nu a putut fi înregistrat."},{status:400});
  const {data:job,error:jobError}=await supabase.from("cad_analysis_jobs").insert({company_id:companyId,project_id:projectId,drawing_id:drawing.id,status:"queued",engine:"libredwg-cloud",vcad_version:VCAD_VERSION,options:body.drawingUnit?{drawingUnit:body.drawingUnit}:{},created_by:user.id}).select("id,status,created_at").single();
  if(jobError||!job){await supabase.from("cad_drawings").update({status:"failed"}).eq("id",drawing.id);return NextResponse.json({error:jobError?.message||"Jobul V-CAD nu a putut fi creat."},{status:400});}
  return NextResponse.json({ok:true,drawingId:drawing.id,job,workerMode:"external"},{status:201});
}
export async function GET(request:Request){
  const {supabase,user,companyId}=await getVcadRequestContext(request); if(!user)return NextResponse.json({error:"Neautorizat."},{status:401}); if(!companyId)return NextResponse.json({error:"Compania activă nu a fost găsită."},{status:403});
  const projectId=new URL(request.url).searchParams.get("projectId")||""; if(!projectId||!(await projectBelongsToCompany(supabase,projectId,companyId)))return NextResponse.json({error:"Proiect invalid."},{status:400});
  const {data,error}=await supabase.from("cad_analysis_jobs").select("id,drawing_id,status,engine,engine_version,vcad_version,attempt,started_at,completed_at,error_message,created_at,cad_drawings(file_name,source_format,revision,status)").eq("company_id",companyId).eq("project_id",projectId).order("created_at",{ascending:false}).limit(40); if(error)return NextResponse.json({error:error.message},{status:400}); return NextResponse.json({jobs:data??[]});
}
