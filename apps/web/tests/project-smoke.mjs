import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const requiredRoutes = [
  "app/(auth)/login/page.tsx",
  "app/(auth)/register/page.tsx",
  "app/(auth)/forgot-password/page.tsx",
  "app/(auth)/reset-password/page.tsx",
  "app/(auth)/onboarding/page.tsx",
  "app/(dashboard)/dashboard/page.tsx",
  "app/(dashboard)/clienti/page.tsx",
  "app/(dashboard)/proiecte/page.tsx",
  "app/(dashboard)/ofertare/page.tsx",
  "app/(dashboard)/materiale/page.tsx",
  "app/(dashboard)/achizitii/page.tsx",
  "app/(dashboard)/echipe/page.tsx",
  "app/(dashboard)/planificare/page.tsx",
  "app/(dashboard)/executie/page.tsx",
  "app/(dashboard)/documente/page.tsx",
  "app/(dashboard)/facturare/page.tsx",
  "app/(dashboard)/rapoarte/page.tsx",
  "app/(dashboard)/assistant-ai/page.tsx",
  "app/(dashboard)/setari/page.tsx",
  "app/invite/[token]/page.tsx",
  "app/api/assistant-ai/route.ts",
  "app/api/billing/integration/route.ts",
  "app/api/billing/integration/test/route.ts",
  "app/api/billing/invoices/route.ts",
  "app/api/billing/invoices/[id]/issue/route.ts",
  "app/api/billing/invoices/[id]/sync/route.ts",
  "app/api/billing/invoices/[id]/cancel/route.ts",
  "app/api/billing/invoices/[id]/payment/route.ts",
  "app/api/billing/invoices/[id]/pdf/route.ts",
];
for (const file of requiredRoutes) assert.ok(statSync(resolve(root, file)).size > 0, `${file} missing or empty`);

const sql = readFileSync(resolve(root, "supabase/setup.sql"), "utf8");
for (const table of ["profiles","companies","company_members","company_invitations","clients","projects","offers","offer_items","materials","purchase_orders","purchase_order_items","teams","tasks","site_reports","documents","invoices","invoice_items","invoice_payments","billing_integrations","project_task_templates"]) {
  assert.match(sql, new RegExp(`create table if not exists public\\.${table}\\b`, "i"), `missing table ${table}`);
}
for (const fn of ["create_company_for_current_user","receive_purchase_order","get_company_invitation","accept_company_invitation","manage_company_member","calculate_invoice_total","get_billing_integration_safe","get_billing_integration_ciphertext","upsert_billing_integration","update_billing_integration_health","recalculate_invoice_from_items","recalculate_invoice_payments","generate_project_tasks","sync_project_tasks_trigger"]) {
  assert.match(sql, new RegExp(`function public\\.${fn}\\b`, "i"), `missing function ${fn}`);
}
assert.match(sql, /enable row level security/i);
assert.match(sql, /bucket_id = 'documents'/);
assert.doesNotMatch(sql, /grant select, insert, update, delete on all tables/i);
assert.equal((sql.match(/\$\$/g) ?? []).length % 2, 0, "unbalanced PostgreSQL dollar quote blocks");

for (const file of ["package.json", "tsconfig.json", "supabase/setup.sql", "supabase/migrations/20260816_wasco_complete.sql", "supabase/auto-project-tasks.sql", "supabase/migrations/20260816_auto_project_tasks.sql"]) {
  assert.ok(statSync(resolve(root, file)).size > 100, `${file} unexpectedly small`);
}

const sourceBundle = requiredRoutes.map((file) => readFileSync(resolve(root, file), "utf8")).join("\n");
assert.doesNotMatch(sourceBundle, /v-cad|vcad/i, "V-CAD must stay outside this delivery");
console.log("project-smoke.mjs: OK");
