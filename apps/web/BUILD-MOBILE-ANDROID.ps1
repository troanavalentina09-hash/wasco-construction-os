$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Mobile = Join-Path $Root "mobile"
Set-Location $Mobile

Write-Host "=== WASCO Mobile - Android APK (EAS Preview) ===" -ForegroundColor Cyan

if (!(Test-Path ".env")) {
  throw "Lipseste mobile\.env. Ruleaza mai intai .\SETUP-MOBILE-WINDOWS.ps1 din radacina WASCO-ERP."
}
$envContent = Get-Content ".env" -Raw
if ($envContent -notmatch "EXPO_PUBLIC_SUPABASE_URL=" -or $envContent -notmatch "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=") {
  throw "mobile\.env nu contine configurarea Supabase completa."
}
if (!(Test-Path "node_modules")) {
  Write-Host "Dependentele mobile lipsesc. Rulez configurarea mai intai..." -ForegroundColor Yellow
  Set-Location $Root
  & (Join-Path $Root "SETUP-MOBILE-WINDOWS.ps1")
  Set-Location $Mobile
}

Write-Host "Build-ul preview produce un APK instalabil direct pe Android." -ForegroundColor Green
Write-Host "La primul build EAS poate cere login si crearea/asocierea proiectului Expo." -ForegroundColor Yellow
npx eas-cli@latest build --platform android --profile preview
if ($LASTEXITCODE -ne 0) { throw "EAS Build a esuat (exit code $LASTEXITCODE)." }
