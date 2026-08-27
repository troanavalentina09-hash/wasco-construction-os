import EntityWorkspace, { type ColumnConfig, type FieldConfig } from "@/components/crud/entity-workspace";
import PageHeader from "@/components/shared/page-header";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function ExecutionPage(){
  const c=await getAppContext();const s=await createClient();
  const[r,p]=await Promise.all([
    s.from("site_reports").select("*,projects(name)").eq("company_id",c.companyId).order("report_date",{ascending:false}),
    s.from("projects").select("id,name").eq("company_id",c.companyId).in("status",["preparation","in_progress","suspended"]).order("name"),
  ]);
  const rows=(r.data??[]).map(report=>{const rel=report.projects as {name?:string}|{name?:string}[]|null;return{...report,project_name:(Array.isArray(rel)?rel[0]:rel)?.name??"—"}});
  const fields:FieldConfig[]=[
    {key:"project_id",label:"Proiect",type:"select",required:true,options:(p.data??[]).map(x=>({value:x.id,label:x.name}))},{key:"report_date",label:"Data raportului",type:"date",required:true,defaultValue:new Date().toISOString().slice(0,10)},
    {key:"weather",label:"Condiții meteo",placeholder:"Senin, 25°C"},{key:"workers_count",label:"Personal în șantier",type:"number",defaultValue:0,min:0,step:1},{key:"progress_percent",label:"Progres proiect %",type:"number",min:0,max:100,step:1},
    {key:"summary",label:"Sumar",type:"textarea",colSpan:2},{key:"works_performed",label:"Lucrări executate",type:"textarea",colSpan:2},{key:"blockers",label:"Blocaje / neconformități",type:"textarea",colSpan:2},{key:"notes",label:"Observații",type:"textarea",colSpan:2},
  ];
  const columns:ColumnConfig[]=[{key:"report_date",label:"Data",kind:"date"},{key:"project_name",label:"Proiect"},{key:"workers_count",label:"Personal",kind:"number"},{key:"progress_percent",label:"Progres",kind:"percent"},{key:"weather",label:"Meteo"},{key:"summary",label:"Sumar"}];
  return <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="Șantier" title="Execuție & rapoarte" description="Jurnal zilnic de șantier: lucrări, personal, progres, blocaje și observații."/><EntityWorkspace table="site_reports" rows={rows as (Record<string,unknown>&{id:string})[]} fields={fields} columns={columns} insertValues={{company_id:c.companyId,created_by:c.userId}} updateValues={{updated_at:new Date().toISOString()}} searchKeys={["project_name","summary","works_performed","blockers"]} addLabel="Raport de șantier"/></main>;
}
