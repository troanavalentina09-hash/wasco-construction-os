$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Invoke-CheckedNative {
    param(
        [Parameter(Mandatory = $true)][string]$Command,
        [Parameter(ValueFromRemainingArguments = $true)][string[]]$Arguments
    )

    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Comanda '$Command $($Arguments -join ' ')' a esuat cu exit code $LASTEXITCODE. Setup-ul s-a oprit aici; corecteaza eroarea si ruleaza din nou SETUP-WINDOWS.ps1."
    }
}

Write-Host "=== WASCO ERP - configurare Windows ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js nu este instalat sau nu este disponibil in PATH."
}

if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host "pnpm nu este activ. Incerc activarea prin Corepack..." -ForegroundColor Yellow
    Invoke-CheckedNative corepack enable
}

if (-not (Test-Path ".env.local")) {
    Copy-Item ".env.example" ".env.local"
    Write-Host "Am creat .env.local din .env.example. Completeaza valorile Supabase inainte de a porni aplicatia." -ForegroundColor Yellow
}

$envText = Get-Content ".env.local" -Raw
if ($envText -notmatch '(?m)^BILLING_ENCRYPTION_KEY=\S+') {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $key = [Convert]::ToBase64String($bytes)
    Add-Content ".env.local" "`nBILLING_ENCRYPTION_KEY=$key"
    Write-Host "Am generat cheia locala pentru criptarea credentialelor de facturare." -ForegroundColor Green
}

$envText = Get-Content ".env.local" -Raw
if ($envText -notmatch '(?m)^NEXT_PUBLIC_APP_URL=') {
    Add-Content ".env.local" "NEXT_PUBLIC_APP_URL=http://localhost:3000"
}

Write-Host "[1/3] Instalez dependentele..." -ForegroundColor Cyan
Invoke-CheckedNative pnpm install

Write-Host "[2/3] Rulez verificarile proiectului..." -ForegroundColor Cyan
Invoke-CheckedNative pnpm check

Write-Host "[3/3] Rulez build-ul de productie..." -ForegroundColor Cyan
Invoke-CheckedNative pnpm build

Write-Host ""
Write-Host "Codul este pregatit." -ForegroundColor Green
Write-Host "Migrarea bazei de date nu este rulata automat. Vezi FINAL-V3-START-HERE.txt pentru pasul Supabase potrivit instalarii tale." -ForegroundColor Yellow
Write-Host "Pentru pornire in dezvoltare: .\START-WASCO.ps1" -ForegroundColor Green
