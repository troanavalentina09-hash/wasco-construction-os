param([Parameter(Mandatory=$true)][string]$BackupFile)
$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupFile)) { throw "Backup inexistent: $BackupFile" }
if (-not $env:WASCO_RESTORE_TEST_DATABASE_URL) { throw "Seteaza WASCO_RESTORE_TEST_DATABASE_URL catre o baza DE TEST goala. Scriptul refuza sa foloseasca DATABASE_URL." }
if ($env:DATABASE_URL -and $env:WASCO_RESTORE_TEST_DATABASE_URL -eq $env:DATABASE_URL) { throw "REFUZ: baza de restore este aceeasi cu productia." }
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) { throw "psql nu este instalat/in PATH." }
Write-Host "Restore drill EXCLUSIV in baza de test..." -ForegroundColor Yellow
& psql $env:WASCO_RESTORE_TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f $BackupFile
if ($LASTEXITCODE -ne 0) { throw "Restore drill a esuat." }
$checks = @"
select 'companies' as table_name, count(*) as rows from public.companies
union all select 'projects',count(*) from public.projects
union all select 'documents',count(*) from public.documents
union all select 'technical_requirements',count(*) from public.technical_requirements;
"@
$checks | & psql $env:WASCO_RESTORE_TEST_DATABASE_URL -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw "Verificarile dupa restore au esuat." }
Write-Host "Restore drill finalizat. Verifica manual count-urile si apoi distruge baza de test." -ForegroundColor Green
