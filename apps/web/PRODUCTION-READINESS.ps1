$ErrorActionPreference = "Stop"
Write-Host "WASCO V3 - Production readiness" -ForegroundColor Cyan
pnpm install --frozen-lockfile
pnpm check
pnpm build
node tests/project-smoke.mjs
node tests/mobile-smoke.mjs
node tests/commercial-v1-smoke.mjs
node tests/technical-truth-smoke.mjs
node tests/construction-intelligence-v3-smoke.mjs
Write-Host "Toate verificarile locale au trecut." -ForegroundColor Green
