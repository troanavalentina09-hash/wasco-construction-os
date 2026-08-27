$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Test-Path "node_modules")) {
    throw "Dependentele nu sunt instalate. Ruleaza mai intai .\SETUP-WINDOWS.ps1"
}

pnpm dev
