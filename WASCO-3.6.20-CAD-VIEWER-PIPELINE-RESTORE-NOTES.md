# WASCO 3.6.20 — CAD viewer pipeline restore

- Restores the complete LibreDWG DXF handoff from `cloud-cad-parser.mjs` to the worker.
- Persists the uploaded `cadViewerArtifact` in `cad_drawings.metadata`.
- Keeps V-CAD fitting analysis logic from 3.6.15 unchanged.
- Keeps the full CAD + V-CAD Control Center as the default when the artifact exists.
- Adds a regression contract proving both the parser handoff and persistence path.

Expected runtime after a new cloud analysis:
- Storage contains `viewer.dxf.gz.part-000` (and more parts when needed).
- `cad_drawings.metadata.cadViewerArtifact.paths` contains those exact paths.
- `/api/vcad/jobs/:id` returns signed `cadViewerArtifact.urls`.
- UI mounts `VcadCadCanvas` instead of the sparse SVG trace.
