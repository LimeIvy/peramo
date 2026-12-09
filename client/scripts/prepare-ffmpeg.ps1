param(
    [Parameter(Mandatory = $true)]
    [string] $RuntimeDirectory,
    [string] $Msys2Root = 'C:\msys64',
    [string] $MakePath
)

$ErrorActionPreference = 'Stop'

$version = '9.1'
$archiveName = "ffmpeg-$version.tar.xz"
$sourceUrl = "https://ffmpeg.org/releases/$archiveName"
# Verified against the FFmpeg release signature and its published signing key.
$sourceSha = '1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433'
$recipe = Join-Path $PSScriptRoot 'build-ffmpeg-windows.sh'
$cache = Join-Path ([System.IO.Path]::GetTempPath()) 'peramo-ffmpeg'
$work = Join-Path $cache ([guid]::NewGuid().ToString('N'))
$build = Join-Path $work 'build'
$archive = Join-Path $cache $archiveName

$msys = (Resolve-Path -LiteralPath $Msys2Root).Path
if (!$MakePath) { $MakePath = Join-Path $msys 'usr/bin/make.exe' }
if (!(Test-Path -LiteralPath (Join-Path $msys 'usr/bin/bash.exe') -PathType Leaf) -or
    !(Test-Path -LiteralPath $MakePath -PathType Leaf)) {
    throw 'FFmpeg packaging requires MSYS2 Bash and GNU Make. Install the MSYS2 make package or pass its path with -MakePath.'
}
$make = (Resolve-Path -LiteralPath $MakePath).Path
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
if (!(Test-Path -LiteralPath $vswhere -PathType Leaf)) {
    throw 'FFmpeg packaging requires Visual Studio with the MSVC x64 C++ build tools.'
}
$visualStudio = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$visualStudio) { throw 'Visual Studio with the MSVC x64 C++ build tools was not found.' }
$vcvars = Join-Path $visualStudio 'VC/Auxiliary/Build/vcvars64.bat'

New-Item -ItemType Directory -Path $build -Force | Out-Null
if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $sourceSha) {
    $part = Join-Path $work $archiveName
    & curl.exe --fail --silent --show-error --location --retry 2 --output $part $sourceUrl
    if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash -ne $sourceSha) {
        throw 'Could not download and verify the pinned FFmpeg source archive.'
    }
    Move-Item -LiteralPath $part -Destination $archive -Force
}
& tar.exe -xf $archive -C $work
if ($LASTEXITCODE -ne 0) { throw 'Could not extract the pinned FFmpeg source archive.' }
$source = Join-Path $work "ffmpeg-$version"
$buildRecipe = Join-Path $work 'build-ffmpeg-windows.sh'
$recipeText = (Get-Content -LiteralPath $recipe -Raw -Encoding UTF8).Replace("`r`n", "`n")
[IO.File]::WriteAllText($buildRecipe, $recipeText)

@'
@echo off
call "%PERAMO_FFMPEG_VCVARS%"
if errorlevel 1 exit /b %errorlevel%
set "PATH=%PERAMO_FFMPEG_MSYS%\usr\bin;%PATH%"
cd /d "%PERAMO_FFMPEG_BUILD%"
"%PERAMO_FFMPEG_MSYS%\usr\bin\bash.exe" --noprofile --norc "%PERAMO_FFMPEG_RECIPE%" "%PERAMO_FFMPEG_SOURCE%" "%PERAMO_FFMPEG_JOBS%" "%PERAMO_FFMPEG_MAKE%"
exit /b %errorlevel%
'@ | Set-Content -LiteralPath (Join-Path $work 'peramo-build.cmd') -Encoding ascii

$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $env:ComSpec
$start.Arguments = '/d /c peramo-build.cmd'
$start.WorkingDirectory = $work
$start.UseShellExecute = $false
$start.EnvironmentVariables['PERAMO_FFMPEG_VCVARS'] = $vcvars
$start.EnvironmentVariables['PERAMO_FFMPEG_MSYS'] = $msys
$start.EnvironmentVariables['PERAMO_FFMPEG_BUILD'] = $build
$start.EnvironmentVariables['PERAMO_FFMPEG_RECIPE'] = $buildRecipe.Replace('\', '/')
$start.EnvironmentVariables['PERAMO_FFMPEG_SOURCE'] = $source.Replace('\', '/')
$start.EnvironmentVariables['PERAMO_FFMPEG_JOBS'] = [string][Math]::Min(12, [Environment]::ProcessorCount)
$start.EnvironmentVariables['PERAMO_FFMPEG_MAKE'] = $make.Replace('\', '/')
$process = [System.Diagnostics.Process]::Start($start)
try {
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "FFmpeg build failed. Build files: $build" }
} finally {
    $process.Dispose()
}

$ffmpegExe = Join-Path $build 'ffmpeg.exe'
$ffmpegVersion = & $ffmpegExe -version
$configuration = $ffmpegVersion -join "`n"
if ($LASTEXITCODE -ne 0 -or $configuration -notmatch 'ffmpeg version 9\.1\b' -or
    $configuration -notmatch '--enable-version3' -or $configuration -match '--enable-(?:gpl|nonfree)(?:\s|$)') {
    throw 'The resulting FFmpeg binary does not match the pinned LGPL build.'
}

$sources = Join-Path $RuntimeDirectory 'sources'
$notices = Join-Path $RuntimeDirectory 'licenses/FFmpeg'
New-Item -ItemType Directory -Path $sources, $notices -Force | Out-Null
Copy-Item -LiteralPath $archive, $buildRecipe -Destination $sources -Force
Copy-Item -LiteralPath (Join-Path $source 'COPYING.LGPLv3') -Destination (Join-Path $notices 'LICENSE.txt') -Force
Copy-Item -LiteralPath (Join-Path $source 'COPYING.GPLv3') -Destination $notices -Force
$binarySha = (Get-FileHash -LiteralPath $ffmpegExe -Algorithm SHA256).Hash
@(
    'Peramo uses FFmpeg licensed under the GNU LGPL version 3 or later.',
    'The included executable is built from the unmodified FFmpeg sources without optional external codecs or libraries.',
    "Source archive: ../../sources/$archiveName",
    "Original release URL: $sourceUrl",
    "Source archive SHA-256: $sourceSha",
    "ffmpeg.exe SHA-256: $binarySha",
    'Build recipe: ../../sources/build-ffmpeg-windows.sh',
    'Build with MSYS2 Bash, make and diffutils, and the Visual Studio x64 C++ build tools.',
    'From an empty build directory and the x64 developer environment, run the recipe with the extracted source directory and number of build jobs.',
    ''
) + $ffmpegVersion | Set-Content -LiteralPath (Join-Path $notices 'BUILD.txt') -Encoding UTF8

Write-Output $ffmpegExe
