WASCO 3.6.4 — UNIVERSAL CAD SELECTION + SEMANTIC EXTENTS

Scop
- click pe orice entitate CAD trebuie sa ramana selectat, fara sa fie sters de selectedReviewId stale
- Control V-CAD afiseaza explicit CE AI SELECTAT
- pentru elemente liniare afiseaza DE LA / PANA LA si lungimea geometriei CAD
- HVAC: o linie de contur poate fi asociata cu centerline-ul V-CAD din apropiere pentru a indica CANALUL
- sursele exacte BOM/review au prioritate pentru cablu, conducta, echipament, ventilator, grila, fitting etc.
- protectia 3.6.2 ramane: o conducta sanitara recunoscuta din layer/linetype nu poate fi suprascrisa de un fixture din apropiere

Modificari web-only
- apps/web/app/api/vcad/jobs/[id]/route.ts: semneaza analysis.json
- apps/web/components/vcad/vcad-cloud-workspace.tsx: transmite analysisUrl + drawingUnit
- apps/web/components/vcad/vcad-interactive-plan.tsx: transmite datele catre CAD Control Center
- apps/web/components/vcad/vcad-cad-canvas.tsx: race guard selectie + identificare semantica + start/end
- scripts/verify-vcad-control-center.mjs: regression contract nou

Nu necesita redeploy Railway. Workerul 2.5.4 ramane neschimbat.
Dupa test local, se face doar deploy Vercel.
