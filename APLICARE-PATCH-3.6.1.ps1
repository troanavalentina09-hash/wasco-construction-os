param(
  [string]$Root = "C:\Users\HP\Desktop\WASCO-CONSTRUCTION-OS-V3.3.0-UNIFIED"
)
$PatchRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Copy-Item "$PatchRoot\VERSION.txt" "$Root\VERSION.txt" -Force
Copy-Item "$PatchRoot\package.json" "$Root\package.json" -Force
Copy-Item "$PatchRoot\apps\web\package.json" "$Root\apps\web\package.json" -Force
Copy-Item "$PatchRoot\services\vcad-worker\package.json" "$Root\services\vcad-worker\package.json" -Force
Copy-Item "$PatchRoot\services\vcad-worker\worker.mjs" "$Root\services\vcad-worker\worker.mjs" -Force
Copy-Item "$PatchRoot\services\vcad-worker\lib\vcad\cloud-vendor\cad-native-importer.js" "$Root\services\vcad-worker\lib\vcad\cloud-vendor\cad-native-importer.js" -Force
Copy-Item "$PatchRoot\services\vcad-worker\tests\fix12-unit-fragment-rescue.mjs" "$Root\services\vcad-worker\tests\fix12-unit-fragment-rescue.mjs" -Force
Write-Host "WASCO 3.6.1 aplicat. Ruleaza: pnpm check" -ForegroundColor Green
