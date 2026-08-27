import fs from "node:fs";
import path from "node:path";

const root=path.resolve(process.cwd());
const need=(p)=>{if(!fs.existsSync(path.join(root,p)))throw new Error(`Missing ${p}`)};
const read=(p)=>fs.readFileSync(path.join(root,p),"utf8");

const required=[
  "supabase/commercial-v1-parts/01-core-schema.sql",
  "supabase/commercial-v1-parts/02-technical-risk-schedule.sql",
  "supabase/commercial-v1-parts/03-workflows-audit.sql",
  "supabase/commercial-v1-parts/04-saas-security.sql",
  "supabase/commercial-v1-parts/05-rls-finalize.sql",
  "app/(dashboard)/gantt/page.tsx","app/(dashboard)/riscuri/page.tsx","app/(dashboard)/calitate/page.tsx",
  "app/(dashboard)/subcontractori/page.tsx","app/(dashboard)/rfi-submittals/page.tsx","app/(dashboard)/schimbari/page.tsx",
  "app/(dashboard)/cost-control/page.tsx","app/(dashboard)/audit/page.tsx","app/(dashboard)/abonament/page.tsx",
  "app/(dashboard)/admin/page.tsx","app/(dashboard)/import-export/page.tsx","app/portal/[token]/page.tsx","app/pricing/page.tsx",
  "app/api/saas/checkout/route.ts","app/api/saas/webhook/route.ts","app/api/privacy/export/route.ts","app/api/import/csv/route.ts","app/api/health/route.ts",
  "lib/scheduling/cpm.ts","lib/project-systems.ts","components/security/mfa-manager.tsx","components/support/support-access-manager.tsx","COMMERCIAL_TASK_CATALOG_ADDON.csv","COMMERCIAL_V1_DEPLOY.md"
];
required.forEach(need);

const tech=read("supabase/commercial-v1-parts/02-technical-risk-schedule.sql");
const core=read("supabase/commercial-v1-parts/01-core-schema.sql");
const workflows=read("supabase/commercial-v1-parts/03-workflows-audit.sql");
const saas=read("supabase/commercial-v1-parts/04-saas-security.sql");
const rls=read("supabase/commercial-v1-parts/05-rls-finalize.sql");
const systems=read("lib/project-systems.ts");

const riskSection=tech.slice(tech.indexOf("insert into public.risk_templates"),tech.indexOf("on conflict(template_key) do update",tech.indexOf("insert into public.risk_templates")));
const riskCount=(riskSection.match(/^\('/gm)||[]).length;
const checks=[
  [systems.includes('"PSI": "Instalații de incendiu"'),"fire label"],
  [(systems.match(/"value":/g)||[]).length>=400,"system catalog UI >=400"],
  [(tech.match(/\('psi-fire-v2-/g)||[]).length===240,"240 Fire & Life Safety tasks"],
  [riskCount>=20,"risk catalog"],
  [tech.includes("rebuild_task_dependencies"),"dependency generator"],
  [tech.includes("generate_project_risks"),"project risk generator"],
  [core.includes("create table if not exists public.task_dependencies"),"task dependencies schema"],
  [core.includes("create table if not exists public.audit_logs"),"audit schema"],
  [workflows.includes("create_ncr_from_inspection"),"NCR workflow"],
  [workflows.includes("project_cost_summary"),"cost summary"],
  [core.includes("forecast_override"),"forecast override"],
  [workflows.includes("reference_type,reference_id") && workflows.includes("change_order"),"change order cost sync"],
  [saas.includes("'starter','Starter',49,490"),"Starter plan"],
  [saas.includes("'professional','Professional',149,1490"),"Professional plan"],
  [saas.includes("'enterprise','Enterprise',449"),"Enterprise plan"],
  [saas.includes("consume_ai_action"),"AI quota"],
  [saas.includes("consume_rate_limit"),"API rate limit"],
  [saas.includes("enforce_plan_feature_write"),"DB feature enforcement"],
  [saas.includes("grant_wasco_support"),"controlled support access"],
  [saas.includes("companies_create_trial_subscription"),"automatic Professional trial"],
  [rls.includes("revoke all on public.api_rate_windows"),"rate table isolation"],
  [rls.includes("grant select on public.audit_logs"),"audit read grant"],
];
for(const [ok,name] of checks){if(!ok)throw new Error(`Commercial smoke failed: ${name}`)}

for(const file of required.filter(x=>x.endsWith('.sql'))){
  const bytes=fs.statSync(path.join(root,file)).size;
  if(bytes>350_000) throw new Error(`${file} is too large for the intended split SQL Editor workflow (${bytes} bytes)`);
}

const addon=read("COMMERCIAL_TASK_CATALOG_ADDON.csv").trim().split(/\r?\n/).length-1;
if(addon!==240)throw new Error(`Fire addon CSV expected 240 rows, got ${addon}`);

console.log(`commercial-v1-smoke.mjs: OK (>=400 systems, 240 Fire/Life Safety tasks, SaaS/security/workflows present)`);
