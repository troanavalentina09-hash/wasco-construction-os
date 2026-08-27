WASCO 3.6.4 - TypeScript hotfix

Corecteaza tipul CadControlBomItem din vcad-cad-canvas.tsx astfel incat sa includa campurile discipline si category, care exista deja in BomItem/API si sunt folosite de selectia semantica.

Nu modifica workerul Railway, schema Supabase sau comportamentul detectorului CAD.

Dupa aplicare rulati:
pnpm check
