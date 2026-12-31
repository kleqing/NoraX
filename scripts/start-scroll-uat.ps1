$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$uatRoot = Join-Path $root '.uat-scroll'
$expanded = Join-Path $uatRoot 'expanded'
$music = Join-Path $expanded 'music'
$previousUserData = $env:NORAX_UAT_USER_DATA

Push-Location $root
try {
  if (!(Test-Path $music)) {
    python scripts/generate-scroll-uat-expanded.py $expanded
    if ($LASTEXITCODE -ne 0) { throw 'Fixture generation failed.' }
  }
  $env:NORAX_UAT_USER_DATA = Join-Path $uatRoot 'user-data'
  Write-Host "UAT userData: $env:NORAX_UAT_USER_DATA"
  Write-Host "Select all 80 folders inside: $music"
  Write-Host "Playlists to import after music: $(Join-Path $expanded 'playlists')"
  npm run dev
  if ($LASTEXITCODE -ne 0) { throw 'NoraX development launch failed.' }
} finally {
  $env:NORAX_UAT_USER_DATA = $previousUserData
  Pop-Location
}
