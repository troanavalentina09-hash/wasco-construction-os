WASCO 3.6.10 Railway build hotfix

Problem fixed:
- fix19-semantic-id-port-boundaries.mjs tried to read apps/web/components/vcad/vcad-cad-canvas.tsx inside the production worker Docker image.
- The worker Dockerfile intentionally copies only services/vcad-worker and packages/vcad-learning, so /app/apps/web does not exist in Railway.

Fix:
- worker fix19 now tests only worker/runtime semantics.
- web namespace/port-boundary assertions remain in scripts/verify-vcad-control-center.mjs, where they already existed and are executed by pnpm check.

No runtime logic, CAD parsing, fitting classification, BOM logic, viewer code, or version number is changed.
Worker remains 2.5.10 / WASCO remains 3.6.10.
