# WASCO 3.6.10 — semantic ID + port-boundary fitting fix

## Ce repară

1. **Canal de 2910 mm selectat ca o singură piesă**
   - `ductRuns[].id` era namespaced pe plan (`PLAN-...:`), dar `ductPieces[].evidence` păstra `straight-run:<id>` fără namespace.
   - UI nu găsea piesele RD ale run-ului și cădea pe fallback-ul întregului tronson.
   - 3.6.10 face binding semantic suffix-aware și namespacează referințele interne la publicarea planului.
   - Rezultat: când există piese RD, viewerul selectează piesele reale de **625 / 1250 mm**, nu tot run-ul.

2. **Cot/teu care înghițea piesele vecine**
   - evidence-ul fittingului avea centerline IDs fără namespace, în timp ce preview centerlines aveau namespace.
   - `explicitLines` nu găsea centerline-urile exacte și folosea toate centerline-urile din apropiere.
   - 3.6.10 leagă IDs suffix-aware și workerul publică explicit centerline/port/junction provenance.

3. **Footprint arbitrar al fittingului**
   - 3.6.9 folosea o lungime vizuală aproximativă (`largest * 0.72`).
   - 3.6.10 folosește porturile fizice detectate:
     - RC: `port-1`, `junction`, `port-2`;
     - RTE/RTR: porturile A/C/D + direcțiile reale;
     - RR: centrele celor două secțiuni reale.
   - Geometria CAD este apoi tăiată la această limită semantică, ca să se vadă forma reală fără over-grouping.

4. **Reducții RR dispărute lângă teuri**
   - piesele RTE/RTR topologice nu păstrau `position`.
   - reduction consensus nu putea calcula distanța și putea suprima RR doar din provenance comun.
   - 3.6.10 păstrează ancora fizică a piesei; o reducție adiacentă este păstrată, iar un duplicat în aceeași poziție rămâne eliminat.

5. **Coborâre sub grindă**
   - fixul 3.6.9 rămâne activ: textul + leader indică un ansamblu de offset pe Z.
   - noul namespace/binding nu schimbă regula de leader autoritar.

## Versiuni

- WASCO: `3.6.10`
- web: `3.6.10`
- worker: `2.5.10`
- runtime marker: `semantic-id-port-boundary-v17`

## Regression test nou

`fix19-semantic-id-port-boundaries.mjs`

Verifică:
- RTE păstrează poziția reală;
- RTE publică centerline A/C/D și porturile lor;
- RC publică porturile reale ale cotului;
- RR adiacent unui teu nu este eliminat;
- namespacing-ul intern păstrează legătura run ↔ piesele 625/1250;
- viewerul folosește port-boundary + geometrie CAD clipped.

Nu necesită migrare DB.
