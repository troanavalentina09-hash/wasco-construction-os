# WASCO 3.6.19 — CAD Viewer Artifact Recovery

- Restores the 3.6.15 primary viewer behavior: full CAD + V-CAD + Control Center is the default whenever a viewer artifact exists.
- Recovers `viewer.dxf.gz.part-*` directly from the deterministic per-job Storage folder when legacy worker metadata did not retain `cadViewerArtifact`.
- Keeps the sparse SVG trace only as fallback.
- Does not change V-CAD fitting analysis, quantities, LibreDWG parsing, or Railway worker 2.5.15.
