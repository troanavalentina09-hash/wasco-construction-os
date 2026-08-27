# WASCO 3.6.5 — Exact Selection + Leader Target

## Scop

Corectează două probleme observate în CAD Control Center pe planul HVAC:

1. piesele HVAC (coturi/teuri/reducții) trebuie să poată fi selectate din planul CAD principal;
2. textul „COBORARE SUB GRINDA” nu trebuie asociat unui cot doar pentru că textul sau geometria sunt în apropiere.

## Selecție piese în planul principal

- Se păstrează selectarea entității CAD reale prin hit-testing.
- O piesă V-CAD este legată mai întâi prin `source_ids`/handle exact.
- Pentru coturi/teuri/reducții alcătuite din mai multe primitive DXF există un fallback controlat: aceeași centerline V-CAD + click local în zona piesei.
- Fallback-ul este limitat la dimensiunea piesei; nu poate eticheta întregul tronson drept cot/teu/reducție.
- Selecția rămâne vizibilă prin `SELECTAT PE PLAN` și panoul `Ce ai selectat`.
- Centerline-urile și fitting-urile din `analysis.json` păstrează provenance (`sourceIds`, evidence, centerlineId) pentru legarea click-ului CAD de obiectul semantic.

## „Coborâre sub grindă”

- LEADER/MLEADER-ul explicit este autoritar.
- Capătul leader-ului către canal stabilește zona offsetului.
- Poziția textului nu mai poate alege un canal/cot apropiat.
- Un offset vertical nu este eligibil pentru fallback-ul de proximitate/topologie folosit la fitting-urile geometrice normale.
- În Control Center, un offset vertical este selectat semantic numai prin leader-ul explicit memorat în provenance.
- Evidence-ul nou include `leader-target:exact` și `leader-entity:<id>`.

## Versiuni

- WASCO/Web: 3.6.5
- V-CAD Worker: 2.5.5
- runtime marker: `2.3.8.5+cloud-primary+cad-viewer-gzip+leader-target-v12`

## Regression checks incluse

- fix13: pipe vs block geometry
- fix14: HVAC neutral-layer geometry
- fix15: explicit leader target authoritative
- V-CAD cloud-first contract
- CAD Control Center contract

`pnpm check` trebuie rulat pe proiectul local înainte de deploy.
