import PageHeader from "@/components/shared/page-header";
import EntityWorkspace, { type ColumnConfig, type FieldConfig } from "@/components/crud/entity-workspace";
import { getAppContext } from "@/lib/app-context";
import { PROJECT_SPECIALTIES } from "@/lib/project-specialties";
import { PROJECT_SYSTEMS, specialtyLabel } from "@/lib/project-systems";
import { createClient } from "@/lib/supabase/server";

export default async function ProjectsPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [{ data: projects = [] }, { data: clients = [] }] = await Promise.all([
    supabase.from("projects").select("*,clients(name)").eq("company_id", context.companyId).neq("status", "archived").order("updated_at", { ascending: false }),
    supabase.from("clients").select("id,name").eq("company_id", context.companyId).order("name"),
  ]);
  const projectRows = projects ?? [];
  const clientRows = clients ?? [];
  const rows = projectRows.map((project) => {
    const relation = project.clients as { name?: string } | { name?: string }[] | null;
    const client = Array.isArray(relation) ? relation[0] : relation;
    return { ...project, client_name: client?.name ?? "—" };
  });
  const fields: FieldConfig[] = [
    { key: "code", label: "Cod proiect", required: true, placeholder: "PRJ-001" },
    { key: "name", label: "Denumire proiect", required: true },
    { key: "client_id", label: "Client", type: "select", options: clientRows.map((client) => ({ value: client.id, label: client.name })) },
    { key: "specialties", label: "Specialități — selectează toate cele aplicabile", type: "multiselect", required: true, colSpan: 2, options: PROJECT_SPECIALTIES.map((value) => ({ value, label: specialtyLabel(value) })) },
    { key: "systems", label: "Sisteme / pachete tehnice — WASCO generează doar ce selectezi", type: "systemselect", colSpan: 2, dependsOnKey: "specialties", options: PROJECT_SYSTEMS.map((item) => ({ value: item.value, label: item.label, group: item.specialty })) },
    { key: "status", label: "Status", type: "select", required: true, defaultValue: "preparation", options: [
      { value: "draft", label: "Ciornă" }, { value: "tendering", label: "Ofertare" }, { value: "preparation", label: "Pregătire" }, { value: "in_progress", label: "În execuție" }, { value: "suspended", label: "Suspendat" }, { value: "completed", label: "Finalizat" }, { value: "cancelled", label: "Anulat" },
    ] },
    { key: "priority", label: "Prioritate", type: "select", required: true, defaultValue: "medium", options: [
      { value: "low", label: "Scăzută" }, { value: "medium", label: "Medie" }, { value: "high", label: "Ridicată" }, { value: "urgent", label: "Urgentă" },
    ] },
    { key: "address", label: "Adresă șantier" },
    { key: "city", label: "Localitate" },
    { key: "county", label: "Județ" },
    { key: "start_date", label: "Data începerii", type: "date" },
    { key: "deadline", label: "Termen", type: "date" },
    { key: "contract_value", label: "Valoare contract", type: "number", defaultValue: 0, min: 0, step: 0.01 },
    { key: "estimated_cost", label: "Cost estimat", type: "number", defaultValue: 0, min: 0, step: 0.01 },
    { key: "currency", label: "Monedă", type: "select", required: true, defaultValue: "RON", options: ["RON", "EUR", "USD"].map((value) => ({ value, label: value })) },
    { key: "progress", label: "Progres %", type: "number", defaultValue: 0, min: 0, max: 100, step: 1 },
    { key: "description", label: "Descriere", type: "textarea", colSpan: 2 },
  ];
  const columns: ColumnConfig[] = [
    { key: "code", label: "Cod" }, { key: "name", label: "Proiect" }, { key: "client_name", label: "Client" }, { key: "specialties", label: "Specialități" }, { key: "status", label: "Status", kind: "status" }, { key: "progress", label: "Progres", kind: "percent" }, { key: "contract_value", label: "Valoare", kind: "money", currencyKey: "currency" }, { key: "deadline", label: "Termen", kind: "date" },
  ];
  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Portofoliu" title="Proiecte" description="Alegi specialitățile și sistemele reale ale lucrării, iar WASCO generează automat WBS-ul tehnic, dependențele, riscurile și controalele necesare. «PSI» este tratat explicit ca Instalații de incendiu." />
      <EntityWorkspace table="projects" rows={rows as (Record<string, unknown> & { id: string })[]} fields={fields} columns={columns} insertValues={{ company_id: context.companyId, created_by: context.userId, country: "România" }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["code", "name", "client_name", "specialties", "city"]} addLabel="Proiect nou" createRedirectPattern="/proiecte/:id" />
    </main>
  );
}
