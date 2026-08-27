# WASCO 3.6.15 Exact Preview Restore

Restores the cloud DWG/DXF parser and worker byte-for-byte to the verified 3.6.15 state, before the 3.6.16 bulge/closed-polyline experiment.

Restored runtime files:
- services/vcad-worker/lib/vcad/cloud-cad-parser.mjs
- services/vcad-worker/lib/vcad/cloud-vendor/cad-native-importer.js
- services/vcad-worker/worker.mjs
- services/vcad-worker/package.json
- root/web version manifests and VERSION.txt

This is a true rollback to worker 2.5.15 / app 3.6.15. It intentionally removes the 3.6.16/3.6.17 parser behavior from runtime.
