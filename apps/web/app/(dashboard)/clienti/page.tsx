import PageHeader from "@/components/shared/page-header";
import EntityWorkspace, { type FieldConfig, type ColumnConfig } from "@/components/crud/entity-workspace";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function ClientsPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const { data = [] } = await supabase
    .from("clients")
    .select("*")
    .eq("company_id", context.companyId)
    .order("name");

  const fields: FieldConfig[] = [
    { key: "name", label: "Denumire client", required: true, placeholder: "Ex. Spital Municipal" },
    { key: "legal_name", label: "Denumire juridică" },
    { key: "cui", label: "CUI / CIF" },
    { key: "registration_number", label: "Nr. Registrul Comerțului" },
    { key: "contact_name", label: "Persoană de contact" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Telefon", type: "tel" },
    { key: "address", label: "Adresă" },
    { key: "city", label: "Localitate" },
    { key: "county", label: "Județ" },
    { key: "notes", label: "Observații", type: "textarea", colSpan: 2 },
  ];
  const columns: ColumnConfig[] = [
    { key: "name", label: "Client" },
    { key: "cui", label: "CUI" },
    { key: "contact_name", label: "Contact" },
    { key: "phone", label: "Telefon" },
    { key: "city", label: "Localitate" },
  ];

  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="CRM" title="Clienți" description="Date de identificare, contacte și beneficiarii proiectelor tale." />
      <EntityWorkspace
        table="clients"
        rows={data as (Record<string, unknown> & { id: string })[]}
        fields={fields}
        columns={columns}
        insertValues={{ company_id: context.companyId, created_by: context.userId }}
        searchKeys={["name", "legal_name", "cui", "contact_name", "email", "phone"]}
        addLabel="Client nou"
        emptyLabel="Nu există clienți. Adaugă primul client pentru a-l folosi în proiecte și facturi."
      />
    </main>
  );
}
