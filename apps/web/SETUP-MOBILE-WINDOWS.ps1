$ErrorActionPreference = "Stop"
Write-Host "=== WASCO Mobile - configurare Windows ===" -ForegroundColor Cyan

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootEnv = Join-Path $Root ".env.local"
$Mobile = Join-Path $Root "mobile"
$MobileEnv = Join-Path $Mobile ".env"

if (!(Test-Path $RootEnv)) { throw "Nu exista .env.local in radacina WASCO." }

$vars = @{}
Get-Content $RootEnv | ForEach-Object {
  if ($_ -match '^\s*([^#][A-Za-z0-9_]+)\s*=\s*(.*)\s*$') { $vars[$matches[1]] = $matches[2].Trim('"') }
}

$url = $vars['NEXT_PUBLIC_SUPABASE_URL']
$key = $vars['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']
if (!$key) { $key = $vars['NEXT_PUBLIC_SUPABASE_ANON_KEY'] }
if (!$url -or !$key) { throw "Lipsesc NEXT_PUBLIC_SUPABASE_URL sau cheia publica Supabase din .env.local." }

@(
  "EXPO_PUBLIC_SUPABASE_URL=$url",
  "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$key"
) | Set-Content -Encoding UTF8 $MobileEnv

function Assert-LastExitCode([string]$Step) {
  if ($LASTEXITCODE -ne 0) {
    throw "$Step a esuat (exit code $LASTEXITCODE). Oprire setup."
  }
}

Push-Location $Mobile
try {
  Write-Host "[1/4] Instalez dependentele Expo..." -ForegroundColor Yellow
  npm install
  Assert-LastExitCode "npm install"

  Write-Host "[2/4] Aliniez automat dependentele la Expo SDK..." -ForegroundColor Yellow
  npx expo install --fix --npm
  Assert-LastExitCode "expo install --fix"

  Write-Host "[3/4] Verific versiunile Expo..." -ForegroundColor Yellow
  npx expo install --check --npm
  Assert-LastExitCode "expo install --check"

  Write-Host "[4/4] TypeScript..." -ForegroundColor Yellow
  npm run typecheck
  Assert-LastExitCode "TypeScript"

  Write-Host "WASCO Mobile este configurat corect." -ForegroundColor Green
  Write-Host "Pornire Metro: .\START-MOBILE.ps1" -ForegroundColor Green
}
finally {
  Pop-Location
}
