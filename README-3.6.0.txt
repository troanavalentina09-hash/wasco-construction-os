WASCO 3.6.0 — CAD CONTROL CENTER

Scop: viewerul CAD devine workspace-ul principal de citire și validare V-CAD.

Implementat:
- CAD interactiv rămâne modul principal; fallback-ul V-CAD rămâne doar rezervă.
- click pe orice entitate CAD -> tip, layer, handle, text și lungime geometrică atunci când poate fi determinată.
- Control V-CAD în interiorul planului: Păstrează / Exclude / De verificat.
- corectare cod, denumire, disciplină și categorie direct în plan.
- Salvează & învață: corecțiile clasificate intră în memoria V-CAD.
- Sugestie AI semantică și sugestie din memoria V-CAD direct în viewer.
- legătură directă între entitatea selectată și liniile BOM care îi conțin handle-ul.
- aprobarea/respingerea liniilor BOM direct din viewer.
- entitățile CAD fără review existent pot fi adăugate manual în cad_review_items din plan.
- fără migrare DB: folosește schema existentă cad_review_items / cad_bom_items / cad_learning_*.
- fără schimbări worker/Railway: patch web + API.

Aplicare peste 3.5.1, apoi pnpm check și restart pnpm dev:web.
