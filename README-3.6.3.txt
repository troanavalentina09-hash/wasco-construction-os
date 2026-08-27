WASCO 3.6.3 - HVAC Geometry Preservation / Regression Guard
============================================================

Scop
----
Corecteaza cazul in care un plan HVAC/desfumare de dimensiune normala este
redat complet in viewer, dar geometria neutra CONTINUOUS a tubulaturii este
eliminata din fluxul analitic. Simptom: echipamentele apar, dar centerline=0,
straightPieces=0 si fittings=0.

Cauza
-----
cloud-stream-separator.mjs folosea broad-v2 chiar si pentru fisiere mult sub
bugetul analitic. Liniile de contur de tubulatura desenate pe layere generice
(MISC/Layer0/XREF-like) nu aveau un token MEP direct si ramaneau doar in preview.
Detectorul HVAC geometry-first nu le mai primea, deci nu putea construi
centerline-uri, canale drepte, coturi, teuri sau reductii.

Fix
---
Pentru desene probabil HVAC si sub 60.000 entitati (si sub analyticalLimit),
WASCO pastreaza modelul complet in fluxul analitic:
  analyticalFilter = hvac-full-model-under-budget-v3

Detectorii HVAC existenti raman autoritari si filtreaza arhitectura prin:
- proximitate la adnotari A x B;
- blacklist de layere arhitecturale;
- limita pentru layere generice;
- clasificarea de disciplina.

Desenele mari continua sa foloseasca filtrarea broad/strict pentru stabilitate.
Fixul sanitar 3.6.2 ramane activ: geometria de bloc mostenita de pe layere D52
este exclusa numai din route takeoff, nu sterge geometria HVAC.

Teste
-----
fix13-pipe-vs-block-geometry: OK
fix14-hvac-neutral-layer-geometry: OK
  - 2 centerlines
  - 8 straightPieces
  - 1 fitting RC 90

Versiuni
--------
WASCO: 3.6.3
Web: 3.6.3
V-CAD worker: 2.5.4
Runtime: 2.3.8.5+cloud-primary+cad-viewer-gzip+hvac-geometry-v11

Deploy
------
1. Aplicati patch-ul peste 3.6.2.
2. pnpm check
3. Redeploy Railway worker (obligatoriu).
4. Redeploy Vercel production pentru alinierea versiunii web 3.6.3.

Nu necesita migrare Supabase.
