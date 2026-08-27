$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backupDir = Join-Path $root "backups"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$out = Join-Path $backupDir "wasco-$stamp.sql"
if (-not $env:DATABASE_URL) { throw "Seteaza DATABASE_URL cu connection string-ul PostgreSQL/Supabase. Nu il salva in repository." }
if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) { throw "pg_dump nu este instalat/in PATH." }
Write-Host "Creez backup logic..." -ForegroundColor Cyan
& pg_dump --no-owner --no-privileges --format=p --file=$out $env:DATABASE_URL
if ($LASTEXITCODE -ne 0) { throw "pg_dump a esuat." }
$hash = (Get-FileHash -Algorithm SHA256 $out).Hash
"$hash  $(Split-Path -Leaf $out)" | Set-Content "$out.sha256"
Write-Host "Backup creat: $out" -ForegroundColor Green
Write-Host "SHA256: $hash"
