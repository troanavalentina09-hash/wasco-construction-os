import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const required = [
  "app/manifest.ts",
  "public/sw.js",
  "app/(dashboard)/mobil/page.tsx",
  "app/(dashboard)/mobil/taskuri/page.tsx",
  "app/(dashboard)/mobil/captura/page.tsx",
  "app/(dashboard)/mobil/raport/page.tsx",
  "app/(dashboard)/mobil/scan/page.tsx",
  "app/api/mobile/task-assignment/route.ts",
  "supabase/mobile-field-ops.sql",
  "mobile/package.json",
  "mobile/app.json",
  "mobile/eas.json",
  "mobile/app/(tabs)/index.tsx",
  "mobile/app/(tabs)/tasks.tsx",
  "mobile/app/(tabs)/camera.tsx",
  "mobile/app/(tabs)/scan.tsx",
  "mobile/app/deliveries.tsx",
  "mobile/app/report.tsx",
  "mobile/lib/offline.ts",
  "mobile/lib/notifications.ts",
  "SETUP-MOBILE-WINDOWS.ps1",
  "START-MOBILE.ps1",
];
for (const relative of required) {
  const full = path.join(root, relative);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) throw new Error(`Missing mobile artifact: ${relative}`);
}

const migration = fs.readFileSync(path.join(root, "supabase/mobile-field-ops.sql"), "utf8");
for (const marker of ["field_photos", "task_activity", "project_assets", "attendance_entries", "push_tokens", "assignee_user_id", "wasco-field-media"]) {
  if (!migration.includes(marker)) throw new Error(`Mobile migration missing ${marker}`);
}

const packageJson = JSON.parse(fs.readFileSync(path.join(root, "mobile/package.json"), "utf8"));
for (const dep of ["expo", "expo-router", "expo-camera", "expo-location", "expo-notifications", "expo-file-system", "@supabase/supabase-js"]) {
  if (!packageJson.dependencies?.[dep]) throw new Error(`Mobile dependency missing ${dep}`);
}

const manifest = fs.readFileSync(path.join(root, "app/manifest.ts"), "utf8");
if (!manifest.includes('start_url: "/mobil"') || !manifest.includes('display: "standalone"')) throw new Error("PWA manifest is not configured for mobile field mode");

const photo = fs.readFileSync(path.join(root, "components/mobile/field-photo-capture.tsx"), "utf8");
if (photo.includes('navigator.onLine ? "Salvează')) throw new Error("SSR-unsafe navigator access remains in JSX");

const assignment = fs.readFileSync(path.join(root, "app/api/mobile/task-assignment/route.ts"), "utf8");
if (!assignment.includes("https://exp.host/--/api/v2/push/send")) throw new Error("Push assignment endpoint missing Expo sender");

console.log("mobile-smoke.mjs: OK (PWA + native Expo + offline + camera + QR + push + field ops)");
