# WASCO ERP

> **Construction Intelligence V3 (19.08.2026):** începe cu `FINAL-V3-START-HERE.txt`, `PATCH-NOTES-CONSTRUCTION-INTELLIGENCE-V3.txt` și `TEST_REPORT-V3.md`. Pentru upgrade de la V2/Commercial V1 cu migrațiile 01–06 deja aplicate, rulează `supabase/commercial-v1-parts/07-construction-intelligence-v3.sql`.

WASCO ERP este aplicația de management operațional și financiar pentru firme de instalații și construcții. Proiectul este construit cu Next.js, TypeScript, Supabase și Tailwind CSS și include fluxurile principale necesare pentru lucru zilnic: clienți, proiecte, ofertare, materiale, achiziții, echipe, planificare, execuție, documente, facturare, rapoarte și asistent AI.

> **V-CAD nu este integrat/embedded în V3.** Conectorul legacy moștenit din V2 este păstrat numai pentru backward compatibility și rămâne inactiv dacă `VCAD_INTEGRATION_SECRET` este gol. Niciun modul V3 nu depinde de V-CAD.

## Module incluse

- Autentificare, înregistrare, resetare parolă și onboarding companie
- Administrare companie, membri, roluri și invitații pe email/link
- Dashboard cu indicatori operaționali
- CRM / Clienți
- Proiecte și fișă de proiect
- Generare automată a planului de lucru la crearea proiectului, din catalogul operațional extins de 2.654 template-uri / 17 specialități
- Ofertare / devize cu poziții, cost, preț, discount, TVA și marjă
- Export ofertă în CSV și tipărire / salvare PDF din browser
- Catalog materiale și stoc minim
- Achiziții și recepție tranzacțională în stoc
- Echipe
- Planificare taskuri, responsabili, termene și progres, cu fază, specialitate, pachet de lucrări, tip core/condițional și status „Nu se aplică”
- Execuție / rapoarte de șantier
- Documente în storage privat Supabase
- Facturare, încasări, sold și scadențe
- Integrare facturare externă: SmartBill, Oblio și FGO, configurabilă din Setări → Integrări
- Rapoarte KPI și export CSV
- WASCO AI Agent V3: tool-uri project-aware, conversații persistente, citations/provenance, project memory și acțiuni cu confirmare umană
- Evidence / Technical Truth: requirements, provenance, evidence coverage, handover readiness, material/lot traceability și Asset Digital Passport
- Compliance Library cu starter pack RO și validare umană obligatorie
- OCR/document indexing persistent + căutare în conținut
- Semnături desenate cu hash + adaptor extern QES/eIDAS
- Plan/Drawing Viewer PDF/DXF/IFC semantic, marcaje legate de assets și revision diff
- OpenBIM IFC GlobalId + BCF import/export
- Project Mailbox pentru corespondență/evidence și attachment integrity/malware pipeline
- Alerte tehnice proactive prin cron, push și adaptor email
- Generator DOCX pentru documente tehnice, cu număr, SHA-256 și status draft
- SSO/SAML prin Supabase Auth pentru organizații configurate
- Arhitectură multi-company cu Row Level Security în Supabase

## 1. Cerințe locale

Ai nevoie de Node.js și pnpm/Corepack instalate pe calculator.

Din PowerShell, în folderul proiectului, poți folosi configurarea automată inclusă:

```powershell
.\SETUP-WINDOWS.ps1
```

Aceasta instalează dependențele, rulează verificările și pornește build-ul de producție. Alternativ, manual:

```powershell
corepack enable
pnpm install
```

Arhiva livrată nu conține `node_modules`. Instalarea locală este intenționată, pentru ca pnpm să instaleze binarele native corecte pentru Windows.

## 2. Configurare Supabase

Fișierul `.env.local` din proiect folosește aceste variabile:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
BILLING_ENCRYPTION_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Dacă folosești proiectul Supabase deja configurat, păstrează valorile existente. Pentru un proiect Supabase nou, completează valorile din Project Settings.

### Migrarea bazei de date

În Supabase Dashboard → **SQL Editor**, rulează integral:

```text
supabase/setup.sql
```

Scriptul creează schema WASCO: companii, membri, invitații, clienți, proiecte, oferte, materiale, achiziții, echipe, taskuri, rapoarte de șantier, documente, facturi, funcții RPC, trigger-e, RLS și bucket-urile private necesare.

Aceeași versiune a schemei este păstrată și ca migrare în:

```text
supabase/migrations/20260816_wasco_complete.sql
```

### Upgrade pentru o bază WASCO deja configurată

Dacă ai deja WASCO funcțional, **nu rerula `setup.sql`**. Catalogul extins este livrat și în batch-uri mici pentru limita SQL Editor. Rulează, în ordine, fișierele din:

```text
supabase/comprehensive-task-catalog-parts/01-foundation.sql
...
supabase/comprehensive-task-catalog-parts/09-templates-08.sql
supabase/comprehensive-task-catalog-parts/10-finalize.sql
```

Migrarea este idempotentă. Ea:

- include și fundația de auto-taskuri (`projects.specialties`, catalog, trigger și metadatele de bază);
- adaugă metadatele `work_package`, `task_class`, `applicability`, `source_ref`, dependențe și versiunea catalogului;
- încarcă 2.654 template-uri pentru 17 specialități plus lifecycle-ul general;
- păstrează taskurile manuale și istoricul taskurilor deja pornite/alocate;
- înlocuiește doar taskurile automate vechi care sunt încă neatinse;
- regenerează automat planurile proiectelor existente cu noul catalog.

### URL-uri de autentificare

Pentru resetarea parolei, configurează în Supabase Auth URL Configuration URL-urile aplicației tale, inclusiv ruta:

```text
http://localhost:3000/reset-password
```

După deploy, adaugă și echivalentul de producție, de exemplu:

```text
https://domeniul-tau.ro/reset-password
```


## 3. Planificare automată pe specialități

La crearea unui proiect, câmpul **Specialități** permite selecție multiplă din 17 domenii:

- HVAC
- Sanitare
- Termice
- Electrice
- Curenți slabi / IT / Securitate
- PSI
- BMS / Automatizări
- Gaze naturale
- Gaze medicale
- Frig tehnologic
- Fotovoltaice / Stocare / EV
- Construcții
- Structură
- Rețele exterioare / Utilități
- Amenajări exterioare
- Ascensoare / Transport vertical
- Echipamente tehnologice

Catalogul `2026.08.16-comprehensive` conține **2.654 template-uri**. Sunt incluse 122 taskuri generale de lifecycle și sute de pachete tehnice. Pentru fiecare pachet tehnic WASCO generează fluxul complet: proiectare/coordonare, submittal/aprobare, achiziție/livrare/recepție, execuție/montaj, inspecții/probe și PIF/closeout.

Principiul este intenționat exhaustiv: pentru specialitățile selectate se generează și pachetele condiționale. Dacă un pachet nu există în proiect, taskurile sale se marchează **Nu se aplică**; nu sunt șterse din bibliotecă și nu mai sunt socotite la taskuri deschise sau întârzieri.

Catalogul acoperă și procesele transversale: contract/scope, RACI, proiectare și coordonare, BIM/CDE, avize, QA/QC, ITP/PCC, faze determinante, SSM, organizare de șantier, logistică, achiziții, FAT/SAT, raportare, situații de lucrări, change orders, testing & commissioning, integrated systems testing, training, as-built, O&M, cartea tehnică, recepție și garanție.

Automatizarea păstrează următoarele reguli:

- datele de start și termen sunt distribuite automat în intervalul `Data începerii → Termen`;
- schimbarea datelor proiectului replanifică doar taskurile automate neîncepute;
- adăugarea unei specialități generează automat pachetul complet lipsă;
- eliminarea unei specialități șterge doar taskurile automate neatinse ale acelei specialități;
- taskurile manuale, pornite sau deja atribuite sunt păstrate;
- `template_key` previne duplicatele;
- în **Planificare** există filtre pe proiect, specialitate, fază, tip și status, plus paginare pentru cataloage mari;
- un pachet condițional poate fi marcat integral **Nu se aplică** sau reactivat dintr-o singură acțiune;
- taskurile includ pachetul de lucrări și explicația de aplicabilitate;
- în fișa proiectului există **Regenerează taskurile**.

Sursele și taxonomiile folosite pentru construirea catalogului sunt documentate în `TASK_CATALOG_SOURCES.md`, iar distribuția numerică este în `TASK_CATALOG_SUMMARY.txt`.

## 4. Integrarea cu aplicația de facturare

WASCO include un strat de integrare server-side pentru **SmartBill, Oblio și FGO**, plus modul intern WASCO. Configurarea se face din **Setări → Integrări → Facturare**.

Fluxul disponibil:

1. Configurezi providerul, CIF-ul companiei, seria și credentialele API.
2. Apeși **Testează conexiunea**.
3. Creezi factura în WASCO ca ciornă, cu poziții, cantități, UM, preț și TVA.
4. Apeși **Emite** pentru transmiterea către provider sau **Emite intern** dacă nu ai integrarea activă.
5. Pentru facturile externe poți sincroniza statusul, deschide PDF-ul, înregistra încasări și anula factura, în limita operațiunilor oferite de API-ul providerului.

Credentialele providerilor sunt criptate cu AES-256-GCM și nu sunt trimise în browser. `BILLING_ENCRYPTION_KEY` trebuie păstrată secretă și stabilă; schimbarea ei după salvarea credentialelor face credentialele existente imposibil de decriptat. `SETUP-WINDOWS.ps1` generează automat cheia dacă lipsește.

Credentialele necesare:

- **SmartBill:** email/username API + token API; CIF și serie.
- **Oblio:** email + API secret; CIF și serie.
- **FGO:** cheie privată API; CIF și serie; mediu UAT sau producție.

Pentru SmartBill, WASCO sincronizează emiterea, PDF-ul și anularea. Încasările introduse din WASCO sunt urmărite local deoarece conectorul nu presupune un payload de încasare neverificat. Pentru Oblio și FGO, conectorul include și transmiterea încasărilor.

> Testarea live a unui provider necesită credentialele reale ale contului respectiv și se face din butonul **Testează conexiunea**. Pachetul nu conține și nu hardcodează credentiale de facturare.

## 5. WASCO AI

Aplicația funcționează și fără cheie OpenAI: asistentul are analize locale pentru stoc, cash-flow, întârzieri, oferte, achiziții și execuție.

Pentru răspunsuri AI extinse poți adăuga în `.env.local`:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.6
```

Cheia `OPENAI_API_KEY` este utilizată exclusiv server-side de ruta `/api/assistant-ai`.

## 6. Verificări înainte de pornire

Rulează:

```powershell
pnpm check
```

Comanda execută:

- TypeScript typecheck
- ESLint
- testele de logică financiară
- smoke-test-ul structural al proiectului și al migrării SQL

Apoi, pentru validarea build-ului pe calculatorul țintă:

```powershell
pnpm build
```

## 7. Pornirea aplicației

### Dezvoltare

```powershell
pnpm dev
```

Deschide:

```text
http://localhost:3000
```

### Producție locală

```powershell
pnpm build
pnpm start
```

## 8. Flux inițial recomandat

1. Rulează `supabase/setup.sql` în proiectul Supabase.
2. Rulează `pnpm install`.
3. Rulează `pnpm check` și `pnpm build`.
4. Rulează `pnpm dev`.
5. Creează primul cont.
6. La onboarding, creează compania.
7. Din **Setări → Acces companie**, invită ceilalți utilizatori și setează rolurile.
8. Din **Setări → Integrări → Facturare**, configurează SmartBill, Oblio sau FGO și testează conexiunea.
9. Creează clienți și proiecte; la proiect selectează toate specialitățile aplicabile, iar WASCO va genera automat catalogul complet relevant.
10. Intră în **Planificare**, filtrează pe specialitate/pachet/fază și marchează `Nu se aplică` pachetele care nu fac parte din proiect; apoi alocă echipe/responsabili și ajustează termenele unde este necesar.

## 9. Securitate și multi-company

Datele de business sunt legate de `company_id`. Schema folosește politici Row Level Security pentru a limita accesul la compania activă a utilizatorului. Operațiunile sensibile de administrare a membrilor și recepția achizițiilor sunt implementate prin funcții SQL/RPC controlate.

Documentele sunt stocate în bucket privat și se descarcă prin URL-uri semnate.

## 10. Deploy

Pentru deploy pe o platformă Next.js/Vercel:

1. Urcă proiectul într-un repository.
2. Configurează variabilele din `.env.local` în mediul de producție.
3. Adaugă opțional `OPENAI_API_KEY` și `OPENAI_MODEL`.
4. Rulează migrarea Supabase înainte de prima utilizare.
5. Folosește `pnpm build` ca verificare de producție.
6. Configurează URL-urile Auth/Redirect din Supabase pentru domeniul final.

## Technical Truth, Evidence & Compliance

WASCO include nativ un strat tehnic de trasabilitate și recepție, fără aplicație separată:

- `/evidenta-tehnica` — requirements, provenance, compliance library, evidence integrity, Reality vs Design, findings și graph explorer;
- `/trasabilitate` — ierarhie tehnică de locații, Digital Passport pe `project_assets`, loturi și instalații;
- `/receptie` — Evidence Coverage, Handover Readiness, Before You Close It și export Handover ZIP;
- mobil — fotografii legate de requirement/asset/location, inclusiv offline;
- AI Assistant — Technical Copilot pe aceleași date WASCO;
- integrare — V-CAD, event bus și inbound email evidence.

AI-ul nu validează automat conformitatea și nu creează NCR/RFI/Change fără acțiune umană explicită. Cerințele extrase automat păstrează sursa și intră în review uman.


## 11. Integrarea V-CAD Engine

Versiunea aceasta nu conține parserul V-CAD și nu dublează codul CAD în ERP. Integrarea este pregătită prin `POST /api/integrations/vcad`, care primește rezultate normalizate pentru locații, asset-uri, cerințe și schimbări de revizie și le introduce în Technical Truth Graph. Vezi `TECHNICAL-TRUTH-INTEGRATION.md`.

## Testare

Vezi `TEST_REPORT-TECHNICAL-TRUTH.md` pentru verificările executate asupra pachetului curent și limita de validare a build-ului în sandbox-ul de test.

## 12. WASCO pe mobil: PWA + aplicație nativă Android/iOS

Versiunea aceasta include două experiențe mobile care folosesc aceeași bază Supabase și aceleași conturi ca WASCO Web.

### A. Mod mobil în aplicația Web / PWA

Ruta optimizată pentru teren este:

```text
/mobil
```

Include navigație mobilă, taskurile mele / azi / întârziate, pontaj, fotografii de șantier, rapoarte zilnice, scanare QR și coadă offline pentru operațiunile de teren. Manifestul PWA și service worker-ul sunt incluse. Datele HTML autentificate nu sunt păstrate în cache-ul service worker; cache-ul conține doar shell-ul offline și asset-uri statice.

Pentru test pe telefon în aceeași rețea locală:

```powershell
.\START-WASCO-LAN.ps1
```

Deschide pe telefon adresa `Network` afișată de Next.js și adaugă `/mobil`.

### B. Aplicație nativă WASCO Mobile

Folderul:

```text
mobile\
```

este o aplicație Expo / React Native separată ca interfață, dar conectată la aceeași bază Supabase. Nu este doar un WebView.

Funcții native incluse:

- autentificare cu același cont WASCO;
- dashboard de șantier;
- pontaj IN/OUT cu locație, dacă utilizatorul permite locația;
- taskurile mele / azi / întârziate / toate;
- start și finalizare task, inclusiv coadă offline;
- reminder local pentru termenul taskului;
- notificare push când un task este atribuit unui utilizator care și-a activat notificările;
- fotografii direct din camera telefonului, asociate proiectului/taskului, cu locație opțională;
- stocare offline a fotografiilor și sincronizare la revenirea internetului;
- raport zilnic de șantier cu semnatar;
- scanare QR și registru de echipamente;
- livrări și recepție integrală de materiale, cu actualizarea tranzacțională a stocului;
- sincronizare automată a cozii offline când aplicația revine în prim-plan.

### Migrarea mobilă Supabase

Pe o bază WASCO existentă rulează o singură dată, separat, în Supabase SQL Editor:

```text
supabase/mobile-field-ops.sql
```

Aceasta adaugă `assignee_user_id`, media de șantier, istoric de task, registru QR, pontaj și token-uri push. Creează și bucket-ul privat `wasco-field-media`.

### Configurare WASCO Mobile pe Windows

Din rădăcina proiectului:

```powershell
.\SETUP-MOBILE-WINDOWS.ps1
```

Scriptul preia automat URL-ul și cheia publică Supabase din `.env.local`, creează `mobile/.env`, instalează dependențele Expo și rulează typecheck-ul aplicației mobile.

Pentru Metro / dezvoltare:

```powershell
.\START-MOBILE.ps1
```

Pentru un APK Android prin EAS:

```powershell
.\BUILD-MOBILE-ANDROID.ps1
```

La primul build, EAS poate cere autentificarea și asocierea proiectului Expo. Pentru build Android local, dacă ai Android Studio + SDK:

```powershell
.\RUN-MOBILE-ANDROID-LOCAL.ps1
```

### Notificări push

În aplicația nativă intră la **Mai mult → Activează notificări**. După ce aplicația are un EAS Project ID, tokenul dispozitivului este legat de utilizatorul autentificat. Când un task primește un nou `Responsabil (cont)` în Planificare, WASCO Web trimite notificarea prin ruta server-side `/api/mobile/task-assignment`.

Dacă folosești securitatea de acces Expo Push, poți adăuga server-side în `.env.local`:

```env
EXPO_ACCESS_TOKEN=
```

Nu pune tokenuri sau credentiale private în `mobile/.env`.

## V-CAD Cloud V1

Integrarea cloud CAD este documentată în `VCAD-CLOUD-V1-START-HERE.md`. Utilizatorul poate încărca DWG/DXF/ZIP din browser sau telefon; procesarea este externalizată către workerul V-CAD Cloud fără AutoCAD local.
