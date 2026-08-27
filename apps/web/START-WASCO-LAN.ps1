$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
Write-Host "WASCO Web pe reteaua locala. Deschide pe telefon adresa Network afisata mai jos." -ForegroundColor Cyan
pnpm exec next dev -H 0.0.0.0
