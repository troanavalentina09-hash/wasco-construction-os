# WASCO 3.6.14 — Shape/Topology Dedup Regression Hotfix

3.6.14 este hotfix-ul pentru regresia observată la `fix14-hvac-neutral-layer-geometry` după instalarea 3.6.13.

## Cauza

3.6.13 a început să publice RC/RR recuperate topologic. Deduplicatorul introdus anterior pentru fittinguri topologice compara numai `junction:<id>` când una dintre piese era topology-bound. Un RC detectat din contur are `shape:<id>`, `centerline-1/2` și `junction-point`, dar nu are `junction:<id>`. Astfel aceeași piesă fizică putea fi publicată de două ori: o dată din shape și o dată din topologie.

## Corecție

- pentru o pereche mixtă `shape <-> topology`, identitatea este confirmată dacă există aceeași pereche de centerline-uri;
- fallback: același `junction-point` în toleranța locală;
- două fittinguri topologice distincte NU sunt unite doar fiindcă împart o entitate;
- două shape-uri consecutive NU sunt unite;
- recuperarea topologică a RC/RR rămâne activă pentru fittingurile care nu au shape corespondent;
- `fix22-full-plan-fitting-reconciliation` rămâne activ;
- adăugat `fix23-shape-topology-dedup-regression`.

Versiuni:
- WASCO: 3.6.14
- V-CAD worker: 2.5.14
