import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const sql = readFileSync(resolve(root, "supabase/comprehensive-task-catalog.sql"), "utf8");
const projectPage = readFileSync(resolve(root, "app/(dashboard)/proiecte/page.tsx"), "utf8");
const planningPage = readFileSync(resolve(root, "app/(dashboard)/planificare/page.tsx"), "utf8");
const bulkActions = readFileSync(resolve(root, "components/tasks/work-package-bulk-actions.tsx"), "utf8");
const specialtyFile = readFileSync(resolve(root, "lib/project-specialties.ts"), "utf8");
const summary = readFileSync(resolve(root, "TASK_CATALOG_SUMMARY.txt"), "utf8");

const specialties = [
  "HVAC",
  "Sanitare",
  "Termice",
  "Electrice",
  "Curenți slabi / IT / Securitate",
  "PSI",
  "BMS / Automatizări",
  "Gaze naturale",
  "Gaze medicale",
  "Frig tehnologic",
  "Fotovoltaice / Stocare / EV",
  "Construcții",
  "Structură",
  "Rețele exterioare / Utilități",
  "Amenajări exterioare",
  "Ascensoare / Transport vertical",
  "Echipamente tehnologice",
];

for (const specialty of specialties) {
  const escaped = specialty.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(sql, new RegExp(`'${escaped}'`), `missing templates for ${specialty}`);
  assert.match(specialtyFile, new RegExp(escaped), `missing project specialty ${specialty}`);
}

assert.match(projectPage, /PROJECT_SPECIALTIES/);
assert.match(projectPage, /type: "multiselect"/);
assert.match(projectPage, /createRedirectPattern="\/proiecte\/:id"/);
assert.match(planningPage, /work_package/);
assert.match(planningPage, /task_class/);
assert.match(planningPage, /not_applicable/);
assert.match(planningPage, /filters=\{filters\}/);
assert.match(planningPage, /pageSize=\{100\}/);
assert.match(bulkActions, /not_applicable/);
assert.match(bulkActions, /task_class.*conditional/s);

assert.match(sql, /function public\.generate_project_tasks\(target_project_id uuid\)/i);
assert.match(sql, /on conflict \(project_id, template_key\) do update/i);
assert.match(sql, /catalog_version/i);
assert.match(sql, /predecessor_template_key/i);
assert.match(sql, /status in \('todo','not_applicable'\)/i);
assert.match(sql, /, 'conditional',/i);
assert.match(sql, /Se aplică dacă proiectul include pachetul/i);

const keys = [...sql.matchAll(/\('(?:GENERAL|[^']+)', '(W26-[A-Z]+(?:-[A-Z]+)?-[0-9]{3,4}(?:-[A-Z])?)'/g)].map((match) => match[1]);
const unique = new Set(keys);
assert.ok(unique.size >= 2600, `expected at least 2600 task templates, got ${unique.size}`);
assert.equal(keys.length, unique.size, "task template keys must be unique");
assert.match(summary, /TOTAL_TEMPLATES=2654/);
assert.match(summary, /SPECIALTIES=17/);

for (const requiredPackage of [
  "Sisteme VRV / VRF",
  "Pluvial vacuum / sifonic",
  "Testare PRAM și continuitate",
  "Rețea sprinklere umedă",
  "Gaze medicale",
  "Baterii / BESS",
  "Structură metalică",
  "Aer comprimat tehnologic",
]) {
  assert.match(sql, new RegExp(requiredPackage.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `missing representative package ${requiredPackage}`);
}

console.log(`auto-tasks.test.mjs: OK (${unique.size} comprehensive templates, ${specialties.length} specialties)`);
