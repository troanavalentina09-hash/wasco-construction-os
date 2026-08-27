# WASCO 3.6.13 — Full-plan fitting reconciliation

## Ground truth de validare (doar test, niciodată runtime)

Pentru planul real **ID01,02 Instalatii de desfumare_2_3.dwg**:

- 16 teuri;
- 25 reducții;
- 8 coturi rectangulare normale;
- 17 ansambluri „coborâre sub grindă” × 4 RC90 = 68 coturi;
- total coturi = 76.

Valorile de mai sus există numai în `fix22-full-plan-fitting-reconciliation.mjs`, ca oracle de regresie. Algoritmul de producție nu conține aceste cantități hardcodate.

## Ce repară 3.6.13

1. **RR/RC topologic nu mai este aruncat din pipeline.** Detectorul cu două brațe producea RR/RC, dar `vcad-analysis-service` publica doar RTE/RTR.
2. **Teuri cu braț CAD duplicat.** Nodurile 4+ sunt canonicalizate numai când două brațe au aceeași direcție; un cross real cu 4 direcții rămâne respins.
3. **Reducții între tronsoane lungi dimensionate.** Două secțiuni A×B rezolvate și coliniare nu mai sunt eliminate doar pentru că `extensionMm` este mare.
4. **Cloud text-only pentru „coborare sub grinda”.** Exporturile LibreDWG fără MLEADER explicit pot folosi un fallback strict: A×B local, same-parent-block, distanță mică față de canal. Nu există fallback generic „text -> cel mai apropiat canal”.
5. **Sublinierile TEXT nu mai sunt tratate ca leader.** Pentru leader slab sunt acceptate polilinii sau segmente diagonale credibile, nu liniile lungi orizontale/verticale de text.
6. **Reconciliere coturi.** Un cluster complet de 4 RC90, aceeași secțiune și același sistem, asociat unui offset confirmat este mutat din „Cot rectangular” în ansamblul de coborâre; nu este dublu numărat.
7. **Test nou `fix22`.** Verifică 4-arm tee canonicalization, RR/RC topologic, cloud text-only offset și partiția 17×4 + 8 normale, fără hardcoding în runtime.

## Versiuni

- WASCO: `3.6.13`
- V-CAD worker: `2.5.13`
- runtime marker: `full-plan-fitting-reconciliation-v20`
