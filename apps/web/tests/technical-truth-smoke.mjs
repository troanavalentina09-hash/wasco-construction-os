import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const p = (...parts) => path.join(root, ...parts);
const need = (relative) => {
  const full = p(relative);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) throw new Error(`Missing Technical Truth artifact: ${relative}`);
};
const read = (relative) => fs.readFileSync(p(relative), "utf8");
const requireIncludes = (text, tokens, scope) => {
  for (const token of tokens) if (!text.includes(token)) throw new Error(`${scope} missing marker: ${token}`);
};

const files = [
  "supabase/commercial-v1-parts/06-technical-truth-evidence.sql",
  "supabase/migrations/20260819_technical_truth_evidence.sql",
  "app/(dashboard)/evidenta-tehnica/page.tsx",
  "app/(dashboard)/trasabilitate/page.tsx",
  "app/(dashboard)/trasabilitate/[id]/page.tsx",
  "app/(dashboard)/receptie/page.tsx",
  "app/api/technical/requirements/extract/route.ts",
  "app/api/technical/evidence/register/route.ts",
  "app/api/technical/reality-check/route.ts",
  "app/api/technical/certificate-match/route.ts",
  "app/api/technical/handover/route.ts",
  "app/api/integrations/vcad/route.ts",
  "app/api/integrations/inbound-email/route.ts",
  "app/api/integrations/events/route.ts",
  "components/technical/requirements-extractor.tsx",
  "components/technical/reality-check.tsx",
  "components/technical/before-close-actions.tsx",
  "components/technical/finding-actions.tsx",
  "components/mobile/field-photo-capture.tsx",
  "components/mobile/qr-asset-scanner.tsx",
  "lib/offline/field-queue.ts",
  "lib/technical/zip.ts",
  "TECHNICAL-TRUTH-INTEGRATION.md",
];
files.forEach(need);

const migration = read(files[0]);
const mirror = read(files[1]);
if (migration !== mirror) throw new Error("Canonical Technical Truth migration and migration mirror differ");
requireIncludes(migration, [
  "technical_locations", "technical_compliance_library", "technical_requirements", "technical_evidence",
  "technical_requirement_evidence", "technical_graph_edges", "technical_material_lots", "technical_installations",
  "technical_findings", "technical_revision_changes", "project_correspondence", "integration_events",
  "technical_sync_requirement_graph", "technical_sync_evidence_graph", "technical_sync_material_lot_graph",
  "technical_sync_installation_graph", "technical_sync_finding_graph", "technical_sync_revision_graph",
  "apply_technical_compliance_item", "create_wasco_task_from_requirement", "create_wasco_action_from_finding",
  "technical_project_readiness", "execution_readiness", "evidence_coverage", "handover_readiness",
  "before_close_blockers", "enable row level security", "tenant_select", "tenant_insert", "tenant_update", "tenant_delete",
  "security definer set search_path=public", "revoke insert,update,delete on public.technical_graph_edges", "revoke select,insert,update,delete on public.integration_events",
], "migration");
if ((migration.match(/\$\$/g) || []).length % 2 !== 0) throw new Error("Unbalanced SQL dollar quotes in Technical Truth migration");
if (/foreach\s+v_doc\s+in\s+array/i.test(migration)) throw new Error("Legacy material-document FOREACH remains in migration");

const shell = read("components/layout/app-shell.tsx");
requireIncludes(shell, ["/evidenta-tehnica", "/trasabilitate", "/receptie"], "sidebar");

const mobileCapture = read("components/mobile/field-photo-capture.tsx");
requireIncludes(mobileCapture, ["locationId", "assetId", "requirementId", "sha256", "crypto.subtle"], "mobile capture");
const queue = read("lib/offline/field-queue.ts");
requireIncludes(queue, ["upsert: true", "maybeSingle", "technical_evidence", "technical_requirement_evidence"], "offline queue");

const evidence = read("app/api/technical/evidence/register/route.ts");
requireIncludes(evidence, ["createHash", "sha256", "downloadError", "technical_requirement_evidence"], "evidence API");
const handover = read("app/api/technical/handover/route.ts");
requireIncludes(handover, ["HASH_MISMATCH", "A_PROIECTARE", "B_EXECUTIE", "C_RECEPTIE", "D_EXPLOATARE", "Execution Readiness", "manifest.json", "evidence-register.csv"], "handover API");
const passport = read("app/(dashboard)/trasabilitate/[id]/page.tsx");
requireIncludes(passport, ["Asset Digital Passport", "Requirements & provenance", "Genealogie material", "Technical Truth Graph"], "asset passport");

const findings = read("components/technical/finding-actions.tsx");
requireIncludes(findings, ["create_wasco_action_from_finding", "Task", "Risk", "NCR", "RFI", "Change"], "native finding actions");
const beforeClose = read("components/technical/before-close-actions.tsx");
requireIncludes(beforeClose, ["create_wasco_task_from_requirement"], "before-close actions");

const vcad = read("app/api/integrations/vcad/route.ts");
requireIncludes(vcad, ["VCAD_INTEGRATION_SECRET", "eventId", "integration_events", "technical_revision_changes"], "V-CAD connector");
const email = read("app/api/integrations/inbound-email/route.ts");
requireIncludes(email, ["WASCO_INBOUND_EMAIL_SECRET", "project_correspondence", "technical_evidence"], "inbound email");
const eventBus = read("app/api/integrations/events/route.ts");
requireIncludes(eventBus, ["WASCO_EVENT_BUS_SECRET", "companyId", "eventIds", "integration_events"], "event bus");

const assistant = read("app/api/assistant-ai/route.ts") + "\n" + read("lib/ai/wasco-agent.ts");
requireIncludes(assistant, ["execution_readiness", "Evidence", "handover_readiness", "source_reference", "technical_material_lots"], "WASCO AI Technical Copilot");

const env = read(".env.example");
for (const key of ["OPENAI_API_KEY=", "OPENAI_MODEL=", "VCAD_INTEGRATION_SECRET=", "WASCO_INBOUND_EMAIL_SECRET=", "WASCO_EVENT_BUS_SECRET="]) {
  const count = env.split(key).length - 1;
  if (count !== 1) throw new Error(`Expected exactly one ${key} in .env.example, got ${count}`);
}

// The abandoned separate product must not survive as a route/module/branding reference.
const ignored = new Set(["node_modules", ".next", ".git"]);
function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|mjs|md|txt|sql|json)$/i.test(e.name)) out.push(full);
  }
  return out;
}
for (const full of walk(root)) {
  const text = fs.readFileSync(full, "utf8");
  const legacyBrand = new RegExp(["built", "proof"].join(""), "i");
  if (legacyBrand.test(text)) throw new Error(`Legacy separate-product branding remains in ${path.relative(root, full)}`);
}

console.log("technical-truth-smoke.mjs: OK (native WASCO evidence/compliance/traceability/handover, integrity, graph, native actions, integrations)");
