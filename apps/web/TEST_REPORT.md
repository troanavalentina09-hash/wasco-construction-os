# WASCO ERP — Test Report

Data verificării: 16 august 2026

## Rezultat pachet de bază pe Windows

Versiunea WASCO instalată pe calculatorul țintă a trecut anterior integral:

- TypeScript typecheck — PASS
- ESLint — PASS
- teste financiare — PASS
- teste integrare facturare — PASS
- smoke test — PASS
- `next build` Next.js 16.2.12 — PASS (`Compiled successfully`)

## Extensie 2026.08.16 — catalog complet de taskuri

Catalog: `2026.08.16-comprehensive`

- 2.654 template-uri active
- 122 taskuri generale de lifecycle / project controls
- 17 specialități tehnice
- metadate pe specialitate, fază, pachet de lucrări, tip `core/conditional`, aplicabilitate, sursă și predecessor
- suport status `not_applicable` / „Nu se aplică”
- regenerare automată pentru proiecte existente și noi
- păstrarea taskurilor manuale și a istoricului operațional deja început/alocat

### PASS — catalog și automatizare

Fișier: `tests/auto-tasks.test.mjs`

Verifică explicit:

- toate cele 17 specialități;
- existența a minimum 2.600 template-uri și exact 2.654 în versiunea curentă;
- unicitatea cheilor de template;
- funcția SQL `generate_project_tasks(target_project_id uuid)`;
- upsert fără duplicate prin `(project_id, template_key)`;
- păstrarea taskurilor manuale / pornite;
- suportul pentru taskuri `conditional` și status `not_applicable`;
- pachete reprezentative HVAC, sanitare, electrice, PSI, medicale, PV/BESS, structură și utilități tehnologice;
- selecția multiplă a celor 17 specialități în formularul proiectului;
- filtrele și metadatele noi din Planificare.

Rezultat:

```text
auto-tasks.test.mjs: OK (2654 comprehensive templates, 17 specialties)
```

### PASS — teste financiare

```text
finance.test.ts: OK
```

### PASS — teste integrare facturare

```text
billing.test.ts: OK
```

### PASS — smoke test structură

```text
project-smoke.mjs: OK
```

### PASS — verificare sintactică TypeScript/TSX pentru fișierele modificate

Fișierele UI și helper-ele modificate au fost transpuse cu TypeScript 5.9.3 fără erori de sintaxă.

## Typecheck / ESLint / build complet în sandbox

Sandbox-ul Linux nu poate reutiliza fidel instalarea pnpm Windows disponibilă în arhiva inițială: legăturile pnpm sunt incomplete pentru Linux, pachetele native sunt Windows (`@next/swc-win32-x64-msvc`, `sharp-win32-x64`), iar registry-ul npm nu este accesibil pentru o reinstalare curată.

Din acest motiv, pentru extensia curentă validarea finală de mediu se face pe calculatorul Windows pe care WASCO este deja instalat și pe care build-ul de bază a trecut:

```powershell
pnpm check
pnpm build
```

## Baza de date — upgrade pentru instalarea existentă

Rulează **doar**:

```text
supabase/comprehensive-task-catalog.sql
```

Migrarea este idempotentă și:

- extinde schema taskurilor și template-urilor;
- încarcă catalogul de 2.654 template-uri;
- dezactivează catalogul vechi;
- șterge numai taskurile automate vechi care sunt încă neatinse;
- păstrează taskurile manuale, cele deja pornite sau atribuite;
- regenerează planurile tuturor proiectelor existente.

Pentru instalări complet noi, aceeași extensie este inclusă în `supabase/setup.sql` și în migrarea `supabase/migrations/20260816_comprehensive_task_catalog.sql`.

## V-CAD

Motorul V-CAD nu este inclus în WASCO; în release-ul curent există însă conectorul V-CAD -> WASCO. Vezi `TECHNICAL-TRUTH-INTEGRATION.md`.

## Mobile / Field Operations update

Verificări suplimentare executate pentru versiunea mobilă:

- `project-smoke.mjs`: PASS
- `mobile-smoke.mjs`: PASS — PWA + Expo native + offline + camera + QR + push + field operations
- `auto-tasks.test.mjs`: PASS — 2.654 template-uri / 17 specialități
- `finance.test.ts`: PASS
- `billing.test.ts`: PASS
- transpile syntax check pe toate fișierele `.ts/.tsx` din pachet: PASS

Validarea completă `pnpm check` / `pnpm build` pentru partea Web și `mobile/npm run typecheck` pentru Expo trebuie executate după instalarea dependențelor pe Windows. Pachetul nu include `node_modules` și mediul de împachetare nu are registry npm disponibil pentru instalarea dependențelor native Expo.

Testarea live a notificărilor push necesită un EAS Project ID, configurarea credentialelor Android/iOS și un dispozitiv real. Codul include înregistrarea tokenului, reasocierea securizată a tokenului la cont, endpoint-ul server-side de atribuire și deep-link către Taskuri.
