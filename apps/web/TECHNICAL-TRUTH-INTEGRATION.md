# WASCO — Technical Truth / Evidence / Compliance

Acest release integrează nativ în WASCO funcțiile de technical truth, evidence, compliance, traceability și handover. Nu există o aplicație separată și nu se dublează modulele WASCO existente de task, risk, QA/QC, RFI, Change, procurement sau asset management.

## 1. Migrare

Rulează după Commercial v1 Parts 01–05:

`supabase/commercial-v1-parts/06-technical-truth-evidence.sql`

Aceeași migrare există și în:

`supabase/migrations/20260819_technical_truth_evidence.sql`

Migrarea este incrementală și extinde `project_assets`; noile entități sunt tenant-scoped, cu RLS și audit.

## 2. Zone UI

- `/evidenta-tehnica` — Compliance Library, requirements/provenance, evidence, Reality vs Design, certificate matching, findings, revisions, correspondence, Technical Truth Graph.
- `/trasabilitate` — locations, asset passport, material lots, installation genealogy.
- `/receptie` — Execution Readiness (din taskurile WASCO), Evidence Coverage, Handover Readiness, Before You Close It, Handover ZIP.
- `/mobil/captura` — field photo cu project/task/location/asset/requirement și sincronizare offline.

## 3. Regula de ownership

WASCO rămâne master pentru:

- projects / companies / users;
- tasks / risks / CPM;
- QA inspections / NCR;
- RFI / submittal / Change;
- purchase orders / materials;
- `project_assets` și QR.

Stratul Technical Truth doar le extinde prin provenance, technical evidence și relații. O constatare poate crea o entitate WASCO existentă numai prin acțiune umană explicită.

## 4. OpenAI opțional

Variabile:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.6
```

Cu cheia configurată sunt disponibile extragerea directă a cerințelor din fișiere și analiza foto Reality vs Design. Fără cheie, aplicația păstrează fluxurile manuale și extragerea locală din text.

Reguli de siguranță implementate:

- nu inventa articole, normative, valori sau acceptance criteria;
- fiecare requirement automat păstrează provenance și pornește `pending`;
- Reality vs Design creează doar un finding pentru review uman;
- AI nu auto-creează NCR, RFI, Risk sau Change.

## 5. V-CAD → WASCO

Configurare:

```env
VCAD_INTEGRATION_SECRET=<secret-lung-random>
```

Endpoint:

`POST /api/integrations/vcad`

Header:

`Authorization: Bearer <VCAD_INTEGRATION_SECRET>`

Payload conceptual:

```json
{
  "eventId": "vcad-project-rev04-001",
  "companyId": "uuid",
  "projectId": "uuid",
  "locations": [{"externalRef":"B1-F02-Z03","name":"Zona 03","type":"zone","parentExternalRef":"B1-F02"}],
  "assets": [{"externalRef":"AHU-01","name":"CTA 01","assetType":"equipment","locationExternalRef":"B1-F02-Z03","designReference":"HVAC-14/REV04"}],
  "requirements": [{"code":"VCAD-AHU-01-Q","title":"Debit proiectat","requirementText":"Q conform rezultatului V-CAD","sourceReference":"HVAC-14/REV04","assetExternalRef":"AHU-01","confidence":98}],
  "revisionChanges": [{"elementType":"duct","elementRef":"D-34","beforeValue":"DN65","afterValue":"DN80","executionImpact":"unknown","confidence":97}]
}
```

Motorul geometric rămâne în V-CAD; WASCO primește și gestionează adevărul tehnic rezultat.

## 6. WASCO Event Bus

Configurare:

```env
WASCO_EVENT_BUS_SECRET=<secret-lung-random>
```

- `GET /api/integrations/events?companyId=<uuid>&projectId=<uuid>` — evenimente Technical Truth `pending`.
- `POST /api/integrations/events` — confirmă procesarea prin payload `{ "companyId": "<uuid>", "eventIds": ["<uuid>"] }`.

Evenimentele sunt emise pentru requirements, evidence, findings, revision changes, material lots și installations.

## 7. Inbound email evidence

Configurare:

```env
WASCO_INBOUND_EMAIL_SECRET=<secret-lung-random>
```

Endpoint provider-neutral:

`POST /api/integrations/inbound-email`

Webhook-ul salvează corespondența de proiect și evidence, cu clasificări precum approval, site_instruction, change, delay, rfi sau general. Providerul de email poate fi conectat ulterior fără schimbarea modelului WASCO.

## 8. Evidence Integrity

Pentru fișiere/fotografii se poate păstra SHA-256. Exportul Handover recalculează hash-ul fișierelor disponibile și marchează discrepanțele în manifest.

## 9. Handover / Carte Tehnică

Exportul creează un ZIP cu index, `manifest.json`, `evidence-register.csv` și documentele disponibile, împărțite în A_PROIECTARE, B_EXECUTIE, C_RECEPTIE și D_EXPLOATARE.

Acesta este un instrument de asistență și organizare. Nu înlocuiește verificarea, semnarea, responsabilitățile profesionale sau cerințele legale aplicabile proiectului.

## 10. Test de acceptanță recomandat

1. Creează proiect.
2. Adaugă location + asset.
3. Încarcă document și extrage requirement.
4. Validează requirement uman.
5. Capturează fotografie cu requirement/asset/location.
6. Verifică SHA-256 și Evidence Graph.
7. Marchează evidence acceptat și urmărește Evidence Coverage.
8. Creează finding Reality vs Design și confirmă manual un Task/NCR/RFI/Change.
9. Leagă PO/material → lot → certificate → installation.
10. Creează requirement `blocking_before_close` și generează taskul WASCO.
11. Generează Handover ZIP și verifică manifestul.
