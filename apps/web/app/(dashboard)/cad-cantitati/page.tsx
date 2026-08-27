import PageHeader from "@/components/shared/page-header";
import VcadCloudWorkspace from "@/components/vcad/vcad-cloud-workspace";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function CadQuantitiesPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const { data: projects } = await supabase
    .from("projects")
    .select("id,name,code,status")
    .eq("company_id", context.companyId)
    .neq("status", "archived")
    .order("name");

  return (
    <main className="mx-auto max-w-[1800px] space-y-6 p-4 pb-24 sm:p-6 lg:p-8">
      <PageHeader
        eyebrow="V-CAD Cloud"
        title="CAD & Cantități"
        description="Încarcă DWG/DXF direct din browser sau telefon. V-CAD procesează desenul în cloud, fără AutoCAD instalat pe dispozitiv, și întoarce planul verificabil, cantitățile, BOM-ul și elementele care necesită confirmare."
      />
      <VcadCloudWorkspace projects={projects ?? []} />
    </main>
  );
}
