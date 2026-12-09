$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'verify-windows-runtime.ps1')
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$runtime = Join-Path $PSScriptRoot '../src-tauri/runtimes/zonos3'
$output = Join-Path $PSScriptRoot '../src-tauri/target/release/bundle/zonos3-runtime-v1'
$name = 'zonos3-windows-x64-cuda.zip'
$asset = Join-Path $output $name
$staged = Join-Path $output ("zonos3-release-" + [guid]::NewGuid().ToString('N') + '.tmp')
$licenses = (Resolve-Path -LiteralPath (Join-Path $runtime 'licenses')).Path
$sources = Join-Path $runtime 'sources'

$required = @('CUDA/EULA.txt', 'CUDA/LICENSE', 'FFmpeg/LICENSE.txt', 'FFmpeg/COPYING.GPLv3',
              'FFmpeg/BUILD.txt', 'ZONOS3/LICENSE', 'ZONOS3/NOTICE', 'ggml/LICENSE')
foreach ($path in $required) {
    if (!(Test-Path -LiteralPath (Join-Path $licenses $path) -PathType Leaf)) {
        throw "Missing ZONOS3 release notice: $path"
    }
}
$metadata = Get-Content -LiteralPath (Join-Path $licenses 'FFmpeg/BUILD.txt') -Raw -Encoding UTF8
$source = [regex]::Match($metadata, '(?m)^Source archive: \.\./\.\./sources/(ffmpeg-[\d.]+\.tar\.xz)\r?$').Groups[1].Value

New-Item -ItemType Directory -Path $output -Force | Out-Null
try {
    Copy-Item -LiteralPath (Join-Path $runtime $name) -Destination $staged
    $zip = [IO.Compression.ZipFile]::Open($staged, [IO.Compression.ZipArchiveMode]::Update)
    try {
        $notice = $zip.CreateEntry('THIRD_PARTY_NOTICES.txt')
        $writer = [IO.StreamWriter]::new($notice.Open())
        try {
            $writer.WriteLine('Peramo ZONOS3 runtime (Windows x64 / NVIDIA CUDA)')
            $writer.WriteLine('This package provides the local speech synthesis runtime for Peramo.')
            $writer.WriteLine('NVIDIA CUDA libraries are provided for use with Peramo under the NVIDIA CUDA Toolkit EULA.')
            $writer.WriteLine('FFmpeg corresponding source and build instructions are in sources/ in this ZIP.')
            $writer.WriteLine('Release: https://github.com/LimeIvy/peramo/releases/tag/zonos3-runtime-v1')
            $writer.WriteLine()
            $writer.WriteLine([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'third-party/zonos3.txt')))
            foreach ($document in Get-ChildItem -LiteralPath $licenses -Recurse -File | Sort-Object FullName) {
                $writer.WriteLine()
                $writer.WriteLine(('=' * 72))
                $writer.WriteLine($document.FullName.Substring($licenses.Length + 1).Replace('\', '/'))
                $writer.WriteLine([IO.File]::ReadAllText($document.FullName))
            }
        } finally {
            $writer.Dispose()
        }
        foreach ($file in @($source, 'build-ffmpeg-windows.sh', 'ffmpeg.sha256')) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip, (Join-Path $sources $file), "sources/$file", [IO.Compression.CompressionLevel]::Fastest
            ) | Out-Null
        }
    } finally {
        $zip.Dispose()
    }
    Move-Item -LiteralPath $staged -Destination $asset -Force
} finally {
    if (Test-Path -LiteralPath $staged) { Remove-Item -LiteralPath $staged }
}

Get-Item -LiteralPath $asset | Select-Object FullName, Length
Get-FileHash -LiteralPath $asset -Algorithm SHA256
