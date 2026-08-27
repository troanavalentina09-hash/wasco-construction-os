# WASCO Commercial v1 — raport de verificare

Data verificării: 18.08.2026

## Verificări executate în mediul de dezvoltare

- TypeScript Web (`tsc --noEmit`): **PASS**
- ESLint (`eslint .`): **PASS**
- Teste financiare: **PASS**
- Teste billing connector: **PASS**
- Catalog tehnic existent: **PASS** — 2.654 template-uri / 17 specialități
- Scheduling/CPM: **PASS**
- Commercial v1 smoke: **PASS** — >=400 sisteme, 240 taskuri Fire & Life Safety v2, SaaS/security/workflows
- Project smoke: **PASS**
- Mobile/PWA smoke: **PASS**

## Acoperire funcțională verificată static/logic

- Technical Engine v2 și selecție sisteme/subsisteme
- Risk Engine automat pe proiect și task
- dependențe FS/SS/FF/SF, lag, CPM/critical path, baseline
- QA/QC + inspections + checklist + NCR
- subcontractori + contracte + documente + evaluare
- RFI/Submittals/approval trail
- Change Orders + task implementare + impact cost
- Project Cost Control: budget/commitment/actual/forecast/EAC
- Document Control: versiuni/revizii/transmittals
- roluri operaționale + permisiuni per proiect
- audit append-only
- planuri SaaS + trial + feature gates + seat/project/AI limits
- Stripe Checkout/Portal/Webhook integration layer
- WASCO Admin
- MFA/TOTP
- GDPR export/request flow + pagini legale template
- rate limiting + app events/health/telemetry
- import CSV + export JSON/CSV
- client/subcontractor portal tokenizat
- suport WASCO cu acces temporar controlat
- PWA + proiect Expo mobil păstrate

## Verificări care trebuie făcute în mediul utilizatorului

1. Rularea celor 6 migrații Commercial v1 în Supabase, în ordine, separat (01–06).
2. `pnpm check` pe Windows după aplicarea patch-ului.
3. `pnpm build` pe Windows. Mediul de verificare folosit pentru acest pachet nu poate finaliza `next build` fără binarul SWC Linux corespunzător; build-ul anterior al proiectului pe Windows a fost valid, dar această versiune trebuie reconfirmată după copiere.
4. Test de izolare RLS cu două companii reale/test separate.
5. Stripe în **test mode**, apoi live mode numai după configurarea cheilor/Price IDs/webhook-ului.
6. Configurarea producției Supabase: SMTP, backup/PITR, Security Advisor, Auth URLs și politica MFA dorită.
7. Completarea paginilor legale cu datele reale ale operatorului înainte de vânzare publică.

## Limitări intenționate

- Motorul geometric V-CAD nu este inclus în WASCO; endpoint-ul de integrare V-CAD -> WASCO este inclus în release-ul curent.
- Importul MS Project / Primavera nu este nativ în v1; există import CSV controlat și export de date.
- Cheile Stripe/Supabase service-role/OpenAI nu sunt incluse în arhivă și nu trebuie puse în client/browser.
