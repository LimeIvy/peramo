$ErrorActionPreference = 'Stop'

& node (Join-Path $PSScriptRoot 'prepare-third-party-licenses.mjs')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
