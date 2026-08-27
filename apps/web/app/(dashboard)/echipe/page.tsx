import EntityWorkspace, { type ColumnConfig, type FieldConfig } from "@/components/crud/entity-workspace";
import PageHeader from "@/components/shared/page-header";
import { getAppContext } from "@/lib/app-context";
import { PROJECT_SPECIALTIES } from "@/lib/project-specialties";
import { createClient } from "@/lib/supabase/server";

export default async function TeamsPage(){
  const c=await getAppContext(); const s=await createClient();
  const {data=[]}=await s.from("teams").select("*").eq("company_id",c.companyId).order("name");
  const fields:FieldConfig[]=[
    {key:"name",label:"Nume echipă",required:true,placeholder:"Echipa HVAC 1"},
    {key:"specialty",label:"Specialitate",type:"select",options:[...PROJECT_SPECIALTIES,"Multidisciplinar"].map(v=>({value:v,label:v}))},
    {key:"lead_name",label:"Șef echipă"},{key:"phone",label:"Telefon",type:"tel"},{key:"member_count",label:"Nr. membri",type:"number",defaultValue:1,min:0,step:1},
    {key:"status",label:"Status",type:"select",required:true,defaultValue:"active",options:[{value:"active",label:"Activă"},{value:"inactive",label:"Inactivă"}]},
    {key:"notes",label:"Componență / observații",type:"textarea",colSpan:2,placeholder:"Nume membri, competențe, autorizări..."},
  ];
  const columns:ColumnConfig[]=[{key:"name",label:"Echipă"},{key:"specialty",label:"Specialitate"},{key:"lead_name",label:"Șef echipă"},{key:"member_count",label:"Membri",kind:"number"},{key:"phone",label:"Telefon"},{key:"status",label:"Status",kind:"status"}];
  return <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="Resurse" title="Echipe" description="Echipe de montaj, specialități, responsabili și disponibilitate."/><EntityWorkspace table="teams" rows={data as (Record<string,unknown>&{id:string})[]} fields={fields} columns={columns} insertValues={{company_id:c.companyId,created_by:c.userId}} updateValues={{updated_at:new Date().toISOString()}} searchKeys={["name","specialty","lead_name","phone"]} addLabel="Echipă nouă"/></main>;
}
