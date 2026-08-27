# WASCO Commercial v1 — instalare și lansare

Această versiune este un upgrade incremental peste WASCO ERP existent. Nu șterge proiectele, taskurile manuale, facturile sau fișierele existente.

## 1. Înainte de migrare

1. Fă un backup al bazei de producție Supabase.
2. Aplică patch-ul de cod și rulează local `pnpm check` + `pnpm build`.
3. Nu rula din nou catalogul comprehensive vechi. Pentru acest release rulează numai fișierele din `supabase/commercial-v1-parts`.

## 2. Migrarea Supabase

În Supabase → SQL Editor → New query rulează, în această ordine și **ca query-uri separate**:

1. `01-core-schema.sql`
2. `02-technical-risk-schedule.sql`
3. `03-workflows-audit.sql`
4. `04-saas-security.sql`
5. `05-rls-finalize.sql`
6. `06-technical-truth-evidence.sql`

Separarea este intenționată: evită limita de mărime a SQL Editor și permite commit-ul modificărilor de enum înainte ca acestea să fie folosite.

După Part 06, proiectele existente sunt reconstruite cu filtrarea pe sisteme, dependențe, riscuri și QA/QC, fără a suprascrie taskurile manuale ori taskurile deja începute/alocate.

## 3. Variabile Vercel

Păstrează variabilele existente și adaugă server-side:

- `SUPABASE_SERVICE_ROLE_KEY` — necesară pentru WASCO Admin și Stripe webhooks.
- `WASCO_ADMIN_EMAILS` — emailurile administratorilor SaaS, separate prin virgulă.
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_STARTER_MONTHLY`
- `STRIPE_PRICE_STARTER_ANNUAL`
- `STRIPE_PRICE_PROFESSIONAL_MONTHLY`
- `STRIPE_PRICE_PROFESSIONAL_ANNUAL`
- opțional `STRIPE_PRICE_ENTERPRISE_MONTHLY/ANNUAL`
- opțional `OPENAI_API_KEY` + `OPENAI_MODEL` pentru extragere directă din documente și Reality vs Design asistat de AI; funcțiile manuale rămân disponibile fără cheia AI.
- `VCAD_INTEGRATION_SECRET` pentru ingestia rezultatelor V-CAD.
- `WASCO_INBOUND_EMAIL_SECRET` pentru webhook-ul de corespondență tehnică.
- `WASCO_EVENT_BUS_SECRET` pentru integrarea event bus.

`NEXT_PUBLIC_APP_URL` trebuie să fie URL-ul public de producție.

Nu expune niciodată `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `BILLING_ENCRYPTION_KEY` sau `OPENAI_API_KEY` cu prefix `NEXT_PUBLIC_`.

## 4. Stripe

Creează produsele/prețurile recurente și pune Price IDs în Vercel. Webhook endpoint:

`https://<domeniul-wasco>/api/saas/webhook`

Evenimentele folosite de aplicație:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

Customer Portal trebuie activat în Stripe dacă vrei ca utilizatorii să-și gestioneze singuri plata, metoda de plată și anularea.

## 5. Supabase Auth / securitate

În producție:

- Site URL = domeniul WASCO;
- redirect URL pentru domeniul WASCO și localhost/staging, după caz;
- email confirmation activ;
- SMTP propriu;
- MFA recomandat și obligatoriu operațional pentru owner/admin;
- rulează Security Advisor după migrare;
- verifică RLS înainte de onboarding-ul clienților externi;
- activează backup/PITR potrivit SLA-ului comercial.

## 6. Staging

Folosește proiect Supabase și proiect/deployment Vercel separate pentru staging. Aplică migrarea întâi în staging, rulează testele de izolare între două companii, apoi promovează în producție.

## 7. Deploy Vercel

După migrare și configurarea variabilelor:

```powershell
cd C:\Users\HP\Desktop\WASCO-ERP
pnpm check
pnpm build
npx vercel@latest --prod
```

## 8. Verificări post-deploy

- `/api/health` răspunde `ok: true`;
- login + MFA;
- creare proiect cu 2-3 specialități și sisteme selectate;
- verifică taskuri, riscuri și Gantt;
- generează un Inspection/NCR;
- creează subcontractor, RFI, submittal și change order;
- verifică Cost Control;
- verifică abonamentul/trial-ul;
- test Stripe în test mode înainte de live mode;
- verifică portalul extern cu token și revocarea lui;
- verifică exportul de date și audit trail;
- verifică pe un cont din compania B că nu poate citi datele companiei A;
- verifică `/evidenta-tehnica`, `/trasabilitate` și `/receptie`;
- înregistrează o dovadă și confirmă SHA-256 + provenance;
- creează o cerință „before close” și generează explicit taskul WASCO;
- generează Handover ZIP și verifică manifestul + evidence register;
- testează un eveniment V-CAD într-un mediu staging înainte de integrarea live.
