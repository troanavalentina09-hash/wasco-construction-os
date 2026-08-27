# WASCO 3.6.11 — Tee boundary + physical fitting dedup

## Cauza găsită pe analiza reală 2.5.10

Analiza jobului `5e4cbdf1-9f12-43eb-8ff4-cdd80c4ee530` a confirmat două defecte rămase:

1. Un RTE a fost deduplicat din două joncțiuni distincte (`JUNC ... :21` și `JUNC ... :22`) aflate la aproximativ 7.27 m una de alta, deoarece ambele împărțeau aceeași geometrie/sursă a canalului principal.
2. Pentru teurile aflate pe o axă principală continuă, `port-A` și `port-C` puteau coincide cu `junction-point` (`extension=0`). Viewerul nu primea astfel limita fizică locală a corpului teului.

## Fix

- fittingurile topologice RTE/RTR/RC nu mai sunt deduplicate doar pe `sourceEntityIds` când au `junction:` explicit;
- două fittinguri topologice sunt duplicate doar dacă au același junction fizic sau sunt local în aceeași zonă (regula de proximitate existentă);
- teurile primesc porturi locale sintetice pentru A/C/D când endpoint-ul topologic este colapsat în nod;
- porturile sunt marcate cu `port-source-*:synthetic-local-boundary` pentru audit;
- păstrăm deduplicarea pentru același junction și pentru detectorii non-topologici unde provenance-ul comun este încă relevant.

## Regression

Adăugat `fix20-tee-local-boundary-dedup.mjs`:

- două teuri la 6 m distanță pe aceeași axă și cu aceeași sursă principală rămân 2 piese;
- porturile A/C nu mai colapsează în junction;
- duplicatul aceluiași junction se deduplică în continuare;
- toate fixurile 7–19 rămân verzi.

Worker: `2.5.11`
Runtime marker: `tee-boundary-dedup-v18`
