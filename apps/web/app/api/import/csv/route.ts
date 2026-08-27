import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

const ALLOWED: Record<string,{fields:string[];required:string[]}>={
  clients:{fields:["name","cui","registration_number","email","phone","address","city","county","country","contact_name","notes","is_active"],required:["name"]},
  materials:{fields:["sku","name","category","unit","stock_qty","min_stock","unit_cost","currency","supplier","notes"],required:["sku","name"]},
  tasks:{fields:["project_id","title","description","assignee_name","status","priority","start_date","due_date","progress","specialty","phase","work_package","task_class"],required:["project_id","title"]},
  cost_codes:{fields:["code","name","category","is_active"],required:["code","name"]},
  subcontractors:{fields:["name","cui","registration_number","contact_name","email","phone","status","rating","notes"],required:["name"]},
};
const numeric=new Set(["stock_qty","min_stock","unit_cost","progress","rating"]);const bools=new Set(["is_active"]);
function normalize(value:unknown,key:string){const v=typeof value==="string"?value.trim():value;if(v==="")return null;if(numeric.has(key)){const n=Number(String(v).replace(",","."));return Number.isFinite(n)?n:null;}if(bools.has(key))return ["1","true","yes","da"].includes(String(v).toLowerCase());return v;}

export async function POST(request:Request){
  try{
    const context=await getAppContext();const supabase=await createClient();const body=await request.json().catch(()=>({})) as {dataset?:string;rows?:Record<string,unknown>[]};const dataset=body.dataset??"";const cfg=ALLOWED[dataset];if(!cfg)return NextResponse.json({error:"Dataset neacceptat."},{status:400});if(!Array.isArray(body.rows)||body.rows.length<1||body.rows.length>2000)return NextResponse.json({error:"Lotul trebuie să conțină 1–2.000 rânduri."},{status:400});
    const payload=body.rows.map((raw,index)=>{const row:Record<string,unknown>={company_id:context.companyId};for(const key of cfg.fields)if(Object.prototype.hasOwnProperty.call(raw,key))row[key]=normalize(raw[key],key);for(const key of cfg.required)if(row[key]===null||row[key]===undefined||row[key]==="")throw new Error(`Rând ${index+2}: câmp obligatoriu lipsă: ${key}`);if(dataset==="tasks"||dataset==="subcontractors")row.created_by=context.userId;return row;});
    if(dataset==="tasks"){
      const projectIds=[...new Set(payload.map(r=>String(r.project_id)))];const {data:projects,error:projectError}=await supabase.from("projects").select("id").eq("company_id",context.companyId).in("id",projectIds);if(projectError)throw projectError;const allowed=new Set((projects??[]).map(p=>p.id));if(projectIds.some(id=>!allowed.has(id)))return NextResponse.json({error:"CSV-ul conține project_id din altă companie sau inexistent."},{status:403});
    }
    const {data,error}=await supabase.from(dataset).insert(payload).select("id");if(error)throw error;return NextResponse.json({inserted:data?.length??payload.length});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Import eșuat."},{status:500});}
}
