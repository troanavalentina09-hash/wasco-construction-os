# WASCO Construction OS 3.6.20 FULL R4

Distribution-only correction. Application version remains 3.6.20 and V-CAD worker remains 2.5.20.

R4 preserves the precompiled runtime bundles under:
- services/vcad-worker/lib/vcad/cloud-packages/cad-import/dist
- services/vcad-worker/lib/vcad/cloud-packages/geometry-engine/dist
- services/vcad-worker/lib/vcad/cloud-packages/construction-model/dist

These directories are runtime dependencies of worker regression tests and cloud analysis and must not be omitted from the release archive.
