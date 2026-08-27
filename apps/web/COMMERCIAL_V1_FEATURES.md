# WASCO Commercial v1 — capabilități

- Technical Engine v2: specialități + sisteme/subsisteme, filtrare condițională și extindere Fire & Life Safety.
- Risk Engine: riscuri automate de proiect/task, scor, prevenție, responsabil, risc rezidual.
- Scheduling: dependențe FS/SS/FF/SF, lag, CPM/critical path și baseline.
- Project Access: roluri operaționale, permisiuni per proiect și licențe office/field.
- QA/QC: inspections, checklist-uri, ITP/PCC, hold/witness points, NCR și reinspecție.
- Subcontractors: registru, contract, scope, expirări, documente și evaluare.
- RFI/Submittals: circuit, review, status, approval trail și impact cost/termen.
- Change Management: variații, poziții, cost/preț, timp și task de implementare.
- Cost Control: budget, commitment, actual, forecast, EAC și marjă.
- Document Control: revizii/versioning, status/approval și transmittals.
- External Portal: acces tokenizat și revocabil pentru client/subcontractor.
- Audit: jurnal append-only before/after pentru entitățile critice.
- SaaS: Starter/Professional/Enterprise, trial 30 zile, hard limits, feature gates și AI quotas.
- Stripe: Checkout subscriptions, webhooks și Customer Portal.
- WASCO Admin: companii, planuri, utilizare AI, evenimente și cereri GDPR.
- Security: RLS, plan enforcement în DB, MFA/TOTP, API rate limit, service-role isolation.
- Privacy/GDPR: export date, cereri de ștergere/rectificare, pagini legal/DPA/subprocesatori.
- Observability: health endpoint, telemetry client/server și global error capture.
- Web/PWA + aplicația Expo mobilă existentă sunt păstrate.


## Technical Truth / Evidence / Compliance — nativ în WASCO

- Evidence Graph: relații proiect → document/revizie → cerință → asset/locație → material/lot → instalare → dovadă → verificare → handover.
- Requirements & Provenance: cerințe cu document, versiune, pagină, secțiune, extras, acceptance criteria, evidence required, confidence și validare umană.
- Compliance Library: reguli reutilizabile cu sursă explicită; aplicarea într-un proiect creează cerințe în status `pending`, nu obligații validate automat.
- Evidence Integrity: SHA-256, fișier original, timestamp, actor, verificare și legături spre document/photo/inspection/task/asset/material.
- Field Evidence: captura mobilă păstrează proiect, task, locație tehnică, asset și requirement; sincronizarea offline este idempotentă.
- Material Traceability: PO/PO item/material → lot/batch → DoP/certificat/fișă tehnică → installation → asset/location/task/subcontractor.
- Digital Passport: extinde registrul unic `project_assets`; nu creează un al doilea registru de asset-uri.
- Revision Intelligence: V-CAD poate furniza schimbări geometrice normalizate; WASCO păstrează before/after, asset/location și impactul de execuție pentru review uman.
- Reality vs Design: analiză manuală sau AI pentru fotografie; rezultatul rămâne finding pentru review și nu creează NCR/Change fără confirmare.
- Native Actions: finding/requirement poate genera explicit entitățile existente WASCO — Task, Risk, NCR, RFI sau Change.
- Readiness: Execution Readiness (taskuri WASCO) + Evidence Coverage + Handover Readiness per proiect și „Before You Close It”.
- Handover: ZIP real cu index, manifest, evidence register și documentele disponibile, structurat A–D pentru fluxul românesc de Carte Tehnică.
- Technical Copilot: întrebări despre recepție, dovezi lipsă, PIF/as-built, schimbări de revizie și loturi fără documentație.
- Integrations: endpoint V-CAD, inbound email evidence și event bus WASCO.
