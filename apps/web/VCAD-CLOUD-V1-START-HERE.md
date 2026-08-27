# WASCO + V-CAD Cloud V1

## Ce este deja implementat
- pagina WASCO `CAD & Cantități`, responsive pentru telefon/tabletă/desktop;
- upload securizat DWG/DXF/ZIP direct în bucket-ul privat `project-files`;
- joburi `queued -> processing -> completed/failed`;
- persistență pentru rezultat, BOM, review și unresolved;
- aprobare/respingere manuală a BOM-ului;
- aprobare rapidă a pozițiilor cu încredere >= 90%;
- preview vectorial SVG servit prin URL semnat;
- RLS multi-tenant pe companie.

## Worker
Workerul este livrat separat în V-CAD la `apps/cloud-worker` și rulează pe Linux/Node fără AutoCAD. Folosește LibreDWG pentru import, V-CAD 2.3.8.5 pentru analiză și Supabase pentru coadă/storage.

## Flux utilizator
1. WASCO -> CAD & Cantități.
2. Selectează proiectul.
3. Încarcă DWG/DXF/ZIP de pe PC sau telefon.
4. Jobul intră în `cad_analysis_jobs`.
5. Workerul cloud procesează fișierul.
6. WASCO afișează preview, BOM, review și unresolved.
7. Utilizatorul aprobă sau respinge pozițiile.

## Reguli de securitate
- `SUPABASE_SERVICE_ROLE_KEY` aparține exclusiv workerului server-side.
- Nu se introduce niciodată într-un `NEXT_PUBLIC_*`, browser sau aplicație mobilă.
- Browserul folosește doar sesiunea utilizatorului și signed upload URL.

## Ce rămâne pentru V1 production
- deploy worker cloud și configurare secrete;
- test end-to-end cu un DWG real;
- hardening XREF extern din ZIP;
- mapare BOM aprobat -> materiale/ofertare/achiziții;
- revizii DWG și delta între revizii.
