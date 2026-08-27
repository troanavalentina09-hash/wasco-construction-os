$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Dir = Join-Path $Root "supabase\commercial-v1-parts"

$files = @(
  "01-core-schema.sql",
  "02-technical-risk-schedule.sql",
  "03-workflows-audit.sql",
  "04-saas-security.sql",
  "05-rls-finalize.sql",
  "06-technical-truth-evidence.sql"
)

Write-Host "=== WASCO Commercial v1 - migrari Supabase ===" -ForegroundColor Cyan
foreach ($file in $files) {
  $path = Join-Path $Dir $file
  if (!(Test-Path $path)) { throw "Lipseste $path" }
  $kb = [math]::Round((Get-Item $path).Length / 1KB, 1)
  Write-Host "OK  $file ($kb KB)"
}
Write-Host ""
Write-Host "Ruleaza cele 6 fisiere in Supabase SQL Editor ca query-uri SEPARATE, in ordinea 01 -> 06." -ForegroundColor Yellow
Write-Host "Nu rula setup.sql si nu rerula vechiul comprehensive-task-catalog.sql." -ForegroundColor Yellow
Write-Host ""
if (Get-Command code -ErrorAction SilentlyContinue) {
  code $Dir
} else {
  explorer $Dir
}
