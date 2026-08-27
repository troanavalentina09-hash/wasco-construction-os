$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$target = Get-Location
Copy-Item "$root\apps\web\components\vcad\vcad-cad-canvas.tsx" "$target\apps\web\components\vcad\vcad-cad-canvas.tsx" -Force
Write-Host "Hotfix 3.6.4 TypeScript aplicat." -ForegroundColor Green
