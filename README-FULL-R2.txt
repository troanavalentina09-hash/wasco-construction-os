WASCO Construction OS 3.6.20 FULL R2

Packaging correction over the first FULL archive:
- includes services/vcad-worker/tests/fix7 through fix25
- includes services/vcad-worker/lib/vcad/cloud-viewer-artifact.mjs
- includes scripts/verify-vcad-cloud-first.mjs
- local relative-import audit: 0 missing imports
- worker regression suite fix7-fix25: PASS in the build workspace
- vcad-cloud-first-contract: PASS
- vcad-control-center-contract: PASS

Runtime versions are unchanged:
- WASCO root: 3.6.20
- V-CAD worker: 2.5.20
- Mobile: 1.1.1

Secrets are intentionally not embedded. Copy .env.local from the existing working WASCO folder when needed.
