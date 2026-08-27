WASCO 3.6.2 - PIPE IDENTIFICATION + EXACT CAD BINDING
=====================================================

Scop
----
Selectia directa din CAD devine sursa de adevar pentru identificarea conductelor.
O LINE/POLYLINE/ARC de pe un layer/linetype de traseu sanitar nu mai poate fi
prezentata drept WC, cada sau alt obiect sanitar doar pentru ca un review vechi
sau un simbol apropiat era selectat anterior.

Corectii web / CAD Control Center
---------------------------------
1. Eliminat bugul de selectie stale-review:
   - click pe o entitate CAD fara review exact -> selectedReviewId devine null;
   - panoul nu mai cade pe ultimul WC/cada selectat anterior.
2. Identificare determinista de conducte direct din geometria CAD:
   - d52-cm -> SAN-CM
   - d52-cmbuc -> SAN-CB
   - d52-cv -> SAN-VM
   - d52_pluvial_balc -> SAN-CT
   - d52-cp / pluvial -> SAN-PL
   - plus CMX/CD/CPH/CTX/CPX.
3. Pentru o conducta, review-ul legat trebuie sa fie din aceeasi familie de traseu.
   Un SAN-WC/SAN-CADA nu mai poate suprascrie o conducta selectata.
4. Memoria AI si sugestia AI sunt filtrate dupa familia conductei selectate.
5. Legatura cu BOM ramane stricta dupa handle/source_id. Nu atribuim cantitati prin
   simpla proximitate.
6. Panoul afiseaza explicit: CONDUCTA - traseu CM/CB/VM/CT/CP.

Corectii worker / cantitati
---------------------------
LibreDWG poate exploda INSERT-urile si poate produce linii copil pe layerul mostenit
al INSERT-ului. Daca INSERT-ul este pe d52-cmbuc, de exemplu, liniile grafice dintr-un
simbol/fiting puteau fi confundate cu metri suplimentari de conducta.

3.6.2 / worker 2.5.3:
- pastreaza rawLayerName si effectiveLayerName;
- marcheaza layerInheritedFromInsert;
- exclude din route takeoff geometria copil a unui block obisnuit cand layerul D52
  a fost doar mostenit de la INSERT;
- geometria din XREF ramane permisa;
- traseele top-level reale raman authoritative.

Validare
--------
- fix7-parser-contract: OK
- fix8-exact-vcad-contract: OK
- fix8-cloud-fixture-preservation: OK
- fix9-cloud-sanitary-route-recovery: OK
- fix10-unit-outlier-sanity: OK
- fix11-viewer-storage-artifact: OK
- fix12-unit-fragment-rescue: OK
- fix13-pipe-vs-block-geometry: OK
- vcad-cloud-first-contract: OK
- vcad-control-center-contract: OK

Regresie IC03 pe exportul AutoCAD de referinta:
- CB 54.972 m
- CM 42.083 m
- VM 16.937 m
- CT 15.216 m

Nu necesita migrare Supabase.
Workerul devine 2.5.3 si necesita redeploy Railway dupa pnpm check.
