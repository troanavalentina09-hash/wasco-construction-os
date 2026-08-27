# WASCO — Test Report Technical Truth / Evidence / Compliance

Data verificării: **19 august 2026**

## Scop

Acest release păstrează WASCO ca singura aplicație și integrează nativ Technical Truth, Evidence, Compliance, Traceability, Asset Digital Passport, Revision Intelligence, Reality vs Design, readiness și Handover. Nu există un produs web separat și nu sunt duplicate motoarele existente de Task/Risk/QA/NCR/RFI/Change/Procurement.

## Verificări executate în sandbox

### PASS — regresie funcțională / structurală

- `npm test`
  - finance: PASS
  - billing: PASS
  - auto tasks: PASS — 2.654 template-uri / 17 specialități
  - scheduling / CPM: PASS
  - Commercial v1 smoke: PASS
  - Technical Truth smoke: PASS
  - Handover ZIP generator: PASS; arhiva generată a fost acceptată de `unzip -t`
- `npm run smoke`
  - project smoke: PASS
  - mobile / PWA / Expo / offline / QR / push smoke: PASS
  - Commercial v1 smoke: PASS
  - Technical Truth smoke: PASS
  - Handover ZIP generator: PASS
- Parse/transpile TypeScript pentru toate fișierele din `app`, `components`, `lib`: **180/180 PASS**.
- Migrarea canonică `supabase/commercial-v1-parts/06-technical-truth-evidence.sql` este byte-identical cu `supabase/migrations/20260819_technical_truth_evidence.sql`: PASS.
- SQL structural smoke: tabele, RPC-uri, readiness view, RLS, graph triggers, event triggers, native WASCO actions și integrările obligatorii sunt prezente: PASS.
- Evidence integrity: SHA-256 la captură/înregistrare și reverificare la Handover; exportul marchează `HASH_MISMATCH`: verificat structural.
- Offline evidence retry: upload idempotent + lookup înainte de insert pentru photo/evidence/link: verificat structural.
- Technical Truth Graph: derivat prin trigger-e `SECURITY DEFINER`; mutațiile directe ale graph-ului sunt revocate pentru utilizatorii autentificați: verificat structural.
- Integration Event Bus: tabel intern; mutațiile/selectarea directă de către utilizatorii autentificați sunt revocate, accesul API folosește service-role: verificat structural.
- Scan după branding/rute ale aplicației separate abandonate: PASS — nu există în sursa livrată.

## Module incluse în patch

- `/evidenta-tehnica`
  - Compliance Library
  - Requirements Engine + provenance
  - Evidence Register + SHA-256
  - Reality vs Design (manual + AI opțional)
  - Certificate / DoP matching
  - Findings → Task/Risk/NCR/RFI/Change WASCO prin confirmare umană
  - Revision Intelligence
  - Corespondență ca evidence
  - Technical Truth Graph
- `/trasabilitate`
  - location hierarchy
  - material lots / batch genealogy
  - material → installation → asset/location/task/subcontractor
  - asset register existent extins, fără duplicare
- `/trasabilitate/[asset-id]`
  - Asset Digital Passport
  - provenance / requirements / evidence / loturi / findings / graph
- `/receptie`
  - Execution Readiness
  - Evidence Coverage
  - Handover Readiness
  - Before You Close It
  - Handover / Carte Tehnică ZIP asistată
- `/mobil/captura`
  - project + task + technical location + asset + requirement
  - SHA-256
  - offline queue idempotent
- WASCO AI
  - Technical Copilot pentru execution/evidence/handover/readiness/revisions/findings/loturi
- integrări
  - V-CAD → WASCO
  - provider-neutral inbound email evidence
  - WASCO Event Bus

## Verificări care NU au putut fi executate în sandbox

### Production typecheck / Next.js build

Arhiva sursă nu conține `node_modules`. Registry-ul npm nu este accesibil din mediul de împachetare; `npm ping` returnează:

`EAI_AGAIN getaddrinfo registry.npmjs.org`

Din acest motiv nu a putut fi instalat toolchain-ul Next.js local și nu au putut fi rulate valid aici `pnpm typecheck`, `pnpm lint`, `pnpm check` sau `pnpm build`. Aceasta este o limită de mediu, nu un rezultat PASS pentru build.

Pe calculatorul de dezvoltare, cu acces la registry, rulează obligatoriu:

```powershell
cd C:\Users\HP\Desktop\WASCO-ERP
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

Dacă `node_modules` din proiect este deja sincronizat cu `pnpm-lock.yaml`, primul pas poate fi omis.

### Supabase live

Migrarea SQL a fost verificată structural, dar **nu a fost executată pe baza Supabase a utilizatorului**, deoarece sandbox-ul nu are conexiunea/credentialele acelui proiect. Pentru upgrade-ul WASCO Commercial v1 existent rulează, după backup:

`supabase/commercial-v1-parts/06-technical-truth-evidence.sql`

Pentru o bază nouă urmează `COMMERCIAL_V1_DEPLOY.md` și rulează Parts 01 → 06 în ordine.

### Integrări externe live

Nu au fost executate apeluri reale către OpenAI, V-CAD, providerul de email sau Event Bus extern deoarece nu sunt incluse credentiale/secrete. Endpoints, auth/secrets, payload validation și fallback-urile locale au fost verificate structural.

## Test de acceptanță după aplicarea migrației

1. Deschide un proiect existent și verifică cele trei scoruri: Execution / Evidence / Handover Readiness.
2. Creează o locație tehnică și leagă un asset existent.
3. Deschide Asset Digital Passport din `/trasabilitate/[id]` sau din QR.
4. Încarcă/alege un document și extrage cerințe; validează uman cerința.
5. Capturează o fotografie legată de requirement + asset + location; verifică SHA-256.
6. Acceptă evidence și verifică actualizarea Evidence Coverage.
7. Creează un finding Reality vs Design și generează explicit un Task/NCR/RFI/Change existent în WASCO.
8. Leagă PO/material → lot/batch → DoP/certificat/fișă → installation → asset.
9. Creează un requirement `blocking_before_close`; verifică „Before You Close It” și taskul WASCO idempotent.
10. Generează Handover ZIP; verifică `00_INDEX/manifest.json`, `evidence-register.csv`, capitolele A–D și integritatea hash-urilor.
11. Repetă o captură offline și sincronizeaz-o de două ori; nu trebuie să apară duplicate.
12. Rulează `pnpm check` și `pnpm build` înainte de deploy-ul de producție.
