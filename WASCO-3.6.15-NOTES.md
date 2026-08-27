# WASCO 3.6.15 — Real Plan Fitting Analysis

3.6.15 corectează analiza fittingurilor HVAC pe plan complet, pe baza geometriei și topologiei reale, fără forțarea cantităților în runtime.

## Corecții

- teuri: ramurile lungi nu mai sunt respinse ca false doar din cauza `extensionMm`; filtrarea rămâne geometrică, pe configurația în 3 brațe și raportul lățimilor;
- reduceri: lățimile porturilor dintr-un contur de reducție validat au prioritate față de o adnotare A×B propagată peste tranziție;
- reduceri consecutive: surse CAD comune indică conectivitate, nu identitate, când fittingurile sunt spațial distincte;
- offseturi sub grindă: recuperare text-only permisă strict pentru trasee EXP dimensionate și confirmate de geometria grinzii;
- offseturi fără leader/text păstrat: recuperare din traversări EXP–grindă nerevendicate de o adnotare explicită;
- RC proiectat 2D suprapus unui offset explicit este reclasificat în ansamblu, nu numărat din nou ca cot normal;
- BOM: ansamblul `4 × RC90` rămâne separat de `Cot rectangular` chiar dacă secțiunea este aceeași.

## Acceptanță pe desenul real de regresie

Rularea locală a motorului pe exportul V-CAD al desenului `ID01,02 Instalatii de desfumare_2_3.dwg` produce:

- 16 teuri;
- 25 reduceri;
- 8 coturi normale;
- 17 ansambluri de coborâre sub grindă;
- 68 coturi în ansamblurile de coborâre;
- 76 coturi total.

Aceste valori sunt criterii de acceptanță/test și nu sunt folosite pentru a forța rezultatul în runtime.

## Versiuni

- WASCO: 3.6.15
- V-CAD worker: 2.5.15
- Mobile: 1.1.1
