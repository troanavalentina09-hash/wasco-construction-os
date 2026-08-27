Set-Location "$PSScriptRoot\..\apps\mobile"
npx eas-cli@latest build --platform android --profile production
