param(
  [string]$Root = "C:\Users\HP\Desktop\WASCO-CONSTRUCTION-OS-V3.3.0-UNIFIED"
)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Copy-Item "$here\services\vcad-worker\tests\fix19-semantic-id-port-boundaries.mjs" "$Root\services\vcad-worker\tests\fix19-semantic-id-port-boundaries.mjs" -Force
Write-Host "WASCO 3.6.10 Railway build hotfix applied."
