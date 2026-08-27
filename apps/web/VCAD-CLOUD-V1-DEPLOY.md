# WASCO + V-CAD Cloud V1

This build runs V-CAD analysis inside WASCO's server runtime. End users only need a browser on PC, tablet or phone; AutoCAD is not required locally.

## Runtime flow

1. Browser requests a signed upload URL.
2. DWG/DXF/ZIP uploads directly to private Supabase Storage.
3. WASCO creates `cad_drawings` + `cad_analysis_jobs`.
4. Next.js `after()` starts V-CAD Cloud analysis on the server.
5. LibreDWG WebAssembly parses DWG; V-CAD 2.3.8.5 produces analysis/BOM/review/preview.
6. Results are saved under tenant RLS and shown in `/cad-cantitati`.

## Deployment

The existing Vercel project already has the Supabase public variables used by WASCO. This release adds no `service_role` requirement.

Vercel installs two new public packages during build:
- `@mlightcad/libredwg-web@0.7.9`
- `adm-zip@0.5.16`

`vercel.json` uses `pnpm install --no-frozen-lockfile` for this transition build. After a successful install, regenerate/commit the lockfile on a networked development machine and the install command can return to the default frozen-lockfile behavior.

## Current ZIP/XREF limitation

ZIP files are accepted and the main DWG/DXF is analyzed. External XREF CAD files are inventoried and shown as a warning; V1 does not yet merge their geometry into the main drawing.
