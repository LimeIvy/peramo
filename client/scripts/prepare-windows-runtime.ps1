param(
    [Parameter(Mandatory = $true)]
    [string] $ZonosRepository,
    [string] $CudaToolkit = $env:CUDA_PATH_V13_5,
    [string] $Msys2Root = 'C:\msys64',
    [string] $MakePath
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$zonosRoot = (Resolve-Path -LiteralPath $ZonosRepository).Path
$runtimeSource = Join-Path $zonosRoot 'servers/ggml/dist/zonos3-windows-x64-cuda'
$output = Join-Path $PSScriptRoot '../src-tauri/runtimes/zonos3'
$licenseDirectory = Join-Path $output 'licenses'
$archivePath = Join-Path $output 'zonos3-windows-x64-cuda.zip'
$runtimeFiles = @('ggml.dll', 'ggml-base.dll', 'ggml-cpu.dll', 'ggml-cuda.dll', 'cudart64_13.dll', 'cublas64_13.dll', 'cublasLt64_13.dll', 'zonos3-server.exe')

foreach ($name in $runtimeFiles) {
    if (!(Test-Path -LiteralPath (Join-Path $runtimeSource $name) -PathType Leaf)) {
        throw "ZONOS3 runtime is missing $name in $runtimeSource."
    }
}

if (!$CudaToolkit -or !(Test-Path -LiteralPath (Join-Path $CudaToolkit 'EULA.txt') -PathType Leaf)) {
    throw 'Pass the CUDA 13.5 Toolkit path with -CudaToolkit to include its redistribution notices.'
}

$ffmpegExe = & (Join-Path $PSScriptRoot 'prepare-ffmpeg.ps1') -RuntimeDirectory $output -Msys2Root $Msys2Root -MakePath $MakePath

$zonosNotices = Join-Path $licenseDirectory 'ZONOS3'
$zonosThirdParty = Join-Path $zonosNotices 'third_party'
$textnormNotices = Join-Path $zonosThirdParty 'zyphra-textnorm'
$ggmlNotices = Join-Path $licenseDirectory 'ggml'
$cudaNotices = Join-Path $licenseDirectory 'CUDA'
New-Item -ItemType Directory -Path $zonosThirdParty, $textnormNotices, $ggmlNotices, $cudaNotices -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $zonosRoot 'LICENSE'), (Join-Path $zonosRoot 'NOTICE') -Destination $zonosNotices -Force
Copy-Item -LiteralPath (Join-Path $zonosRoot 'third_party/licenses') -Destination $zonosThirdParty -Recurse -Force
$textnorm = Join-Path $zonosRoot 'third_party/zyphra-textnorm'
Copy-Item -LiteralPath (Join-Path $textnorm 'LICENSE'), (Join-Path $textnorm 'NOTICE'), (Join-Path $textnorm 'licenses') -Destination $textnormNotices -Recurse -Force
Copy-Item -LiteralPath (Join-Path $zonosRoot 'servers/ggml/ggml/LICENSE') -Destination $ggmlNotices -Force
Copy-Item -LiteralPath (Join-Path $CudaToolkit 'EULA.txt') -Destination $cudaNotices -Force
Copy-Item -LiteralPath (Join-Path $CudaToolkit 'LICENSE') -Destination $cudaNotices -Force

$stagingArchive = "$archivePath.$([guid]::NewGuid()).tmp"
try {
    $zip = [System.IO.Compression.ZipFile]::Open($stagingArchive, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($name in $runtimeFiles) {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $runtimeSource $name), $name, [System.IO.Compression.CompressionLevel]::Fastest) | Out-Null
        }
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $ffmpegExe, 'ffmpeg.exe', [System.IO.Compression.CompressionLevel]::Fastest) | Out-Null
    } finally {
        $zip.Dispose()
    }
    Move-Item -LiteralPath $stagingArchive -Destination $archivePath -Force
} finally {
    if (Test-Path -LiteralPath $stagingArchive) {
        Remove-Item -LiteralPath $stagingArchive
    }
}
$ffmpegHash = (Get-FileHash -LiteralPath $ffmpegExe -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $output 'sources/ffmpeg.sha256'), $ffmpegHash)
Get-Item -LiteralPath $archivePath | Select-Object FullName, Length
Get-FileHash -LiteralPath $archivePath -Algorithm SHA256
