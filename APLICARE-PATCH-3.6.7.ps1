param(
  [string]$Root = "C:\Users\HP\Desktop\WASCO-CONSTRUCTION-OS-V3.3.0-UNIFIED"
)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$items = Get-ChildItem -Force $here | Where-Object { $_.Name -ne "APLICARE-PATCH-3.6.7.ps1" }
foreach ($item in $items) {
  Copy-Item $item.FullName $Root -Recurse -Force
}
Write-Host "WASCO 3.6.7 patch applied to $Root"
