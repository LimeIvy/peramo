$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$runtime = Join-Path $PSScriptRoot '../src-tauri/runtimes/zonos3'
$sources = Join-Path $runtime 'sources'
$notices = Join-Path $runtime 'licenses/FFmpeg'
foreach ($name in @('sources/build-ffmpeg-windows.sh', 'sources/ffmpeg.sha256', 'licenses/FFmpeg/BUILD.txt', 'licenses/FFmpeg/LICENSE.txt', 'licenses/FFmpeg/COPYING.GPLv3', 'zonos3-windows-x64-cuda.zip')) {
    if (!(Test-Path -LiteralPath (Join-Path $runtime $name) -PathType Leaf)) {
        throw "Missing $name. Run scripts/prepare-windows-runtime.ps1 before bundling Windows."
    }
}

$build = Get-Content -LiteralPath (Join-Path $notices 'BUILD.txt') -Raw -Encoding UTF8
$sourceName = [regex]::Match($build, '(?m)^Source archive: \.\./\.\./sources/(ffmpeg-[\d.]+\.tar\.xz)\r?$').Groups[1].Value
$sourceDigest = [regex]::Match($build, '(?m)^Source archive SHA-256: ([a-fA-F0-9]{64})\r?$').Groups[1].Value
$binaryDigest = (Get-Content -LiteralPath (Join-Path $sources 'ffmpeg.sha256') -Raw).Trim()
$describedBinaryDigest = [regex]::Match($build, '(?m)^ffmpeg\.exe SHA-256: ([a-fA-F0-9]{64})\r?$').Groups[1].Value
if (!$sourceName -or !$sourceDigest -or $binaryDigest -notmatch '^[a-fA-F0-9]{64}$' -or $binaryDigest -ne $describedBinaryDigest) {
    throw 'FFmpeg build metadata is incomplete. Rebuild using scripts/prepare-windows-runtime.ps1.'
}
$source = Join-Path $sources $sourceName
if (!(Test-Path -LiteralPath $source -PathType Leaf) -or (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $sourceDigest) {
    throw "The matching FFmpeg source archive is missing or has a different checksum: $sourceName"
}

$zip = [System.IO.Compression.ZipFile]::OpenRead((Join-Path $runtime 'zonos3-windows-x64-cuda.zip'))
try {
    $entry = $zip.GetEntry('ffmpeg.exe')
    if (!$entry) { throw 'The ZONOS3 archive does not contain ffmpeg.exe.' }
    $stream = $entry.Open()
    try {
        if ((Get-FileHash -InputStream $stream -Algorithm SHA256).Hash -ne $binaryDigest) {
            throw 'The FFmpeg executable does not match the bundled build metadata. Rebuild the ZONOS3 runtime.'
        }
    } finally {
        $stream.Dispose()
    }
} finally {
    $zip.Dispose()
}

Write-Output "Verified ZONOS3 FFmpeg binary and corresponding source ($sourceName)."
