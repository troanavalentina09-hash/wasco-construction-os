param(
  [string]$Target = "C:\Users\HP\Desktop\WASCO-CONSTRUCTION-OS-V3.3.0-UNIFIED"
)

$ErrorActionPreference = "Stop"
$Source = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Aplic WASCO 3.6.2 - Pipe Identification + Exact CAD Binding peste:" $Target -ForegroundColor Cyan
Copy-Item (Join-Path $Source "VERSION.txt") $Target -Force
Copy-Item (Join-Path $Source "package.json") $Target -Force
Copy-Item (Join-Path $Source "README-3.6.2.txt") $Target -Force
Copy-Item (Join-Path $Source "apps") $Target -Recurse -Force
Copy-Item (Join-Path $Source "scripts") $Target -Recurse -Force
Copy-Item (Join-Path $Source "services") $Target -Recurse -Force
Write-Host "Patch 3.6.2 aplicat. Ruleaza: pnpm check" -ForegroundColor Green
