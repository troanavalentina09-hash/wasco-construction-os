# WASCO 3.6.12 — Ground-truth fitting recovery

## Scop

Recuperarea fittingurilor HVAC care există geometric în plan, dar rămâneau subclasificate în 3.6.11.

Valorile de control manual pentru desenul real `ID01,02 Instalatii de desfumare_2_3.dwg` sunt folosite exclusiv ca benchmark de validare, NU sunt hardcodate în runtime:

- teuri total: 16;
- reductii: 25;
- coturi normale: 8;
- coborari sub grinda: 17 ansambluri = 68 x RC90.

## Modificări

### 1. Teuri RTE/RTR — propagare locală de secțiune

`duct-topology-piece-detector.js`

- păstrează regula geometrică 3 brațe + pereche coliniară + ramură perpendiculară;
- dacă A/C aparțin aceleiași axe continue și ramura nu are text A×B propriu, recuperează secțiunea numai când există informație coerentă de înălțime B;
- B se propagă doar dacă este invariant și necontradictoriu;
- lățimea A/C/D lipsă se ia din geometria reală a brațului;
- poate folosi un profil de secțiune al aceluiași sistem și aceleiași lățimi, numai din assignments cu încredere >= 0.60;
- dacă profilurile se contrazic, piesa rămâne unresolved;
- evidence nou: `section-source-X:topology-width+common-height` / `system-section-profile`.

### 2. Reducții RR — boundary transition reintrodus cu validare strictă

`duct-boundary-transition-detector.js` + `vcad-analysis-service.js`

Detectorul boundary-transition exista, dar nu mai intra deloc în lista autoritară.

3.6.12 îl reintroduce numai pentru candidați validați:

- aceeași rețea / același sistem;
- axe aproximativ paralele și gap local;
- ambele secțiuni A×B rezolvate;
- schimbare reală de secțiune >= 50 mm;
- lungime de tranziție între 30 și 2000 mm;
- confidence >= 0.58;
- candidatul nu poate coincide cu un junction de 3+ brațe;
- candidatul nu poate dubla un RR geometry-shape deja acceptat;
- poziția și porturile tranziției sunt păstrate explicit pentru viewer/hit-test.

Runtime evidence: `ground-truth-recovery:boundary-transition`.

### 3. Cot RC — recuperarea unui singur port lipsă

`duct-rectangular-elbow-dimension-resolver.js`

- dacă doar un port are A×B rezolvat și geometria confirmă aceleași lățimi pe cot, se poate recupera portul opus;
- B se propagă din portul cunoscut;
- dacă ambele porturi sunt necunoscute sau lățimile geometrice nu sunt compatibile, cotul rămâne unresolved;
- evidence: `elbow-opposite-port`.

### 4. Coborâre sub grindă — MLEADER nested / landing-gap

`duct-vertical-offset-annotation-detector.js`

- păstrează regula leader-only: textul fără leader NU publică offset;
- acceptă variante textuale prescurtate de tip `COBORARE SUB GR.` / `COBOARA SUB GR`;
- recuperează MLEADER explicit când vertexul exportat nu cade în toleranța clasică de 220 mm față de text, dar leaderul trece aproape de text sau textul și leaderul sunt în același parent block;
- nu reintroduce fallback-ul periculos text -> canal apropiat.

### 5. Audit în warnings

Pentru fiecare plan HVAC, analiza scrie acum o linie de audit:

`Recuperare fittinguri 3.6.12: RR boundary X candidați -> Y validați; tee cu secțiune propagată Z; RC cu port propagat N; offseturi sub grindă M.`

Aceasta permite verificarea directă în DB după reanalizare, fără a ghici ce detector a produs diferența.

## Regression test nou

`fix21-ground-truth-fitting-recovery.mjs`

Verifică:

- recuperare RTR cu ramură fără text propriu, pe baza B comun + lățime geometrică;
- recuperare RR boundary valid;
- blocarea RR dacă tranziția coincide cu un nod 3-way;
- recuperare RC cu un singur port dimensionat;
- recuperare MLEADER nested cu text prescurtat;
- confirmă explicit că numerele benchmark nu sunt hardcodate în runtime.

## Versiuni

- WASCO: `3.6.12`
- web: `3.6.12`
- worker: `2.5.12`
- worker marker: `2.3.8.5+cloud-primary+cad-viewer-gzip+ground-truth-fitting-recovery-v19`
