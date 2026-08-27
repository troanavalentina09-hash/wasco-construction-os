import EntityWorkspace, { type ColumnConfig, type FieldConfig } from "@/components/crud/entity-workspace";
import PageHeader from "@/components/shared/page-header";
import { getAppContext } from "@/lib/app-context";
import { PROJECT_SPECIALTIES } from "@/lib/project-specialties";
import { createClient } from "@/lib/supabase/server";

export default async function MaterialsPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const { data = [] } = await supabase.from("materials").select("*").eq("company_id", context.companyId).order("name");
  const rows = (data ?? []).map((row) => ({ ...row, stock_status: Number(row.stock_qty ?? 0) <= Number(row.min_stock ?? 0) ? "Stoc minim" : "OK" }));
  const fields: FieldConfig[] = [
    { key: "sku", label: "Cod / SKU", required: true, placeholder: "MAT-001" },
    { key: "name", label: "Denumire", required: true },
    { key: "category", label: "Categorie", type: "select", options: [...PROJECT_SPECIALTIES, "Consumabile", "General"].map((value) => ({ value, label: value })) },
    { key: "unit", label: "UM", required: true, defaultValue: "buc" },
    { key: "stock_qty", label: "Stoc curent", type: "number", defaultValue: 0, step: 0.01 },
    { key: "min_stock", label: "Stoc minim", type: "number", defaultValue: 0, min: 0, step: 0.01 },
    { key: "unit_cost", label: "Cost unitar", type: "number", defaultValue: 0, min: 0, step: 0.01 },
    { key: "sale_price", label: "Preț ofertare", type: "number", defaultValue: 0, min: 0, step: 0.01 },
    { key: "supplier", label: "Furnizor uzual" },
    { key: "location", label: "Locație depozit" },
    { key: "notes", label: "Observații", type: "textarea", colSpan: 2 },
  ];
  const columns: ColumnConfig[] = [
    { key: "sku", label: "Cod" }, { key: "name", label: "Material" }, { key: "category", label: "Categorie" }, { key: "stock_qty", label: "Stoc", kind: "number" }, { key: "unit", label: "UM" }, { key: "unit_cost", label: "Cost", kind: "money" }, { key: "sale_price", label: "Preț", kind: "money" }, { key: "stock_status", label: "Stare" },
  ];
  return <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="Depozit" title="Materiale" description="Catalog intern, costuri, prețuri de ofertare și niveluri de stoc."/><EntityWorkspace table="materials" rows={rows as (Record<string, unknown> & { id: string })[]} fields={fields} columns={columns} insertValues={{ company_id: context.companyId, created_by: context.userId }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["sku", "name", "category", "supplier"]} addLabel="Material nou"/></main>;
}
