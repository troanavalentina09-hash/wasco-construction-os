$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location (Join-Path $Root "mobile")
Write-Host "=== WASCO Mobile - Android local ===" -ForegroundColor Cyan
Write-Host "Necesita Android Studio + Android SDK + un emulator sau telefon cu USB debugging." -ForegroundColor Yellow
npm run android
