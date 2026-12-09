$ErrorActionPreference = 'Stop'

$release = 'https://github.com/openssl/installer/releases/download/publish/4.1.1-2/OpenSSL-x64-hybridCRT-4.1.1.msi'
$msiHash = 'A28D0E3E607BC5BEF0138644E2EA8DB0D5ACD1D7BC0A408341EDE2323B9DAB04'
$runtime = Join-Path $PSScriptRoot '../src-tauri/runtimes/openssl'
# These cabinet entries are the two runtime DLLs in the official installer's bin folder.
$files = @(
    @{ Entry = 'libcrypto4x64.dll'; Name = 'libcrypto-4-x64.dll'; Hash = 'C19D677676EFD6AE024B1FB9A4F1555F03CEC582A65C0F1F59925C5475A4D27B' }
    @{ Entry = 'libssl4x64.dll'; Name = 'libssl-4-x64.dll'; Hash = '43D053C702F6A2284617794CA7B6592CDBD160609BFD6FA6AC5A82CAF0F4A605' }
    @{ Entry = 'LICENSE.txt'; Name = 'LICENSE.txt'; Hash = 'ED72CE2B51EE58F117E5A021E2E04AF158857F40269FBC03491F0B2A99DBCC96' }
)

$missingOrInvalid = $files | Where-Object {
    $path = Join-Path $runtime $_.Name
    !(Test-Path -LiteralPath $path -PathType Leaf) -or (Get-FileHash -LiteralPath $path).Hash -ne $_.Hash
}
if ($missingOrInvalid) {
    $sevenZip = (Get-Command 7z.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
    if (!$sevenZip) { $sevenZip = Join-Path $env:ProgramFiles '7-Zip/7z.exe' }
    if (!(Test-Path -LiteralPath $sevenZip -PathType Leaf)) {
        throw 'Install 7-Zip to extract the OpenSSL DLLs from the official MSI.'
    }

    $work = Join-Path $env:TEMP ("peramo-openssl-" + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    $msi = Join-Path $work 'openssl.msi'
    $cabinet = Join-Path $work 'disk1.cab'
    $entries = @($files.Entry)
    try {
        & curl.exe --fail --location --silent --show-error --output $msi $release
        if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $msi).Hash -ne $msiHash) {
            throw 'Could not download and verify the official OpenSSL 4.1.1 MSI.'
        }

        & $sevenZip e -y "-o$work" -- $msi 'disk1.cab' | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not extract the cabinet from the OpenSSL MSI.' }
        & $sevenZip e -y "-o$work" -- $cabinet @entries | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not extract the OpenSSL DLLs and license.' }

        foreach ($file in $files) {
            if ((Get-FileHash -LiteralPath (Join-Path $work $file.Entry)).Hash -ne $file.Hash) {
                throw "Unexpected checksum for OpenSSL file $($file.Name)."
            }
        }
        New-Item -ItemType Directory -Path $runtime -Force | Out-Null
        foreach ($file in $files) {
            Copy-Item -LiteralPath (Join-Path $work $file.Entry) -Destination (Join-Path $runtime $file.Name) -Force
        }
    } finally {
        $stagingFiles = @($msi, $cabinet) + @($entries | ForEach-Object { Join-Path $work $_ })
        Remove-Item -LiteralPath $stagingFiles -ErrorAction SilentlyContinue
        if (!(Get-ChildItem -LiteralPath $work -Force)) { Remove-Item -LiteralPath $work }
    }
}

Write-Output 'Verified OpenSSL 4.1.1 x64 runtime and license.'
