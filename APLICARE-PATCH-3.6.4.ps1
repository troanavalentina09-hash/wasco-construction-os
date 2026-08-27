param(
  [string]$Root = "C:\Users\HP\Desktop\WASCO-CONSTRUCTION-OS-V3.3.0-UNIFIED"
)
$ErrorActionPreference = "Stop"
$PatchRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$files = @(
  "VERSION.txt",
  "package.json",
  "README-3.6.4.txt",
  "scripts\verify-vcad-control-center.mjs",
  "apps\web\package.json",
  "apps\web\app\api\vcad\jobs\[id]\route.ts",
  "apps\web\components\vcad\vcad-cloud-workspace.tsx",
  "apps\web\components\vcad\vcad-interactive-plan.tsx",
  "apps\web\components\vcad\vcad-cad-canvas.tsx"
)
foreach ($rel in $files) {
  $src = Join-Path $PatchRoot $rel
  $dst = Join-Path $Root $rel
  $dir = Split-Path -Parent $dst
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  Copy-Item -LiteralPath $src -Destination $dst -Force
}
Write-Host "WASCO 3.6.4 aplicat in $Root" -ForegroundColor Green
Write-Host "Ruleaza: cd `"$Root`"; pnpm check" -ForegroundColor Cyan
