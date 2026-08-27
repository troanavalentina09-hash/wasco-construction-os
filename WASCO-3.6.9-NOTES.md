# WASCO 3.6.9 — fitting split + under-beam Z-offset assembly

## Ce repară

- Fittingurile nu mai sunt delimitate prin simple centerline-uri „cele mai apropiate”. Viewerul construiește brațe topologice locale: 2 brațe aproximativ perpendiculare pentru cot, 3 brațe cu ax principal + ramificație pentru teu/RTR, respectiv pereche coliniară pentru reducție.
- Când există footprint semantic, nu mai suprapunem și toate primitivele CAD din provenance. Aceste primitive pot fi comune cu canalul sau fittingul vecin și produceau exact selecția „lipită” din screenshot.
- `COBORARE SUB GRINDA` este tratată ca **ansamblu de offset pe Z**, nu ca un cot 2D. În plan, traseul rămâne drept; V-CAD evidențiază zona locală indicată de leader pe canal.
- Semantica pentru offset păstrează compatibilitatea BOM: `RC`, cantitate `4`, dar label-ul este `Ansamblu coborâre sub grindă - 4 × cot rectangular 90°` și evidence-ul păstrează `assembly-type:under-beam-drop`.
- Leader-ul rămâne autoritar. Text fără leader nu publică offset.

## Reguli geometrice

- Cot: 2 porturi locale, unghi țintă ~90°.
- Teu / RTR: 3 porturi, două coliniare/opuse + o ramificație aproximativ perpendiculară.
- RR: 2 porturi opuse + footprint trapezoidal din secțiunile de intrare/ieșire.
- Coborâre sub grindă: schimbare pe Z; footprint local drept în XY, centrat în capătul leader-ului. Dacă lățimea grinzii este măsurată, aceasta definește lungimea zonei; altfel se folosește o fereastră locală raportată la secțiunea canalului.
- Lungimile 625/1250 mm rămân exclusiv pentru canalele drepte și nu sunt folosite ca lungime vizuală a fittingurilor.

## Versiuni

- WASCO: 3.6.9
- Web: 3.6.9
- Worker: 2.5.9
- Worker marker: `under-beam-assembly-topology-boundary-v16`
