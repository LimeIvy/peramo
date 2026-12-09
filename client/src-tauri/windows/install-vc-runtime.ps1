$ErrorActionPreference = 'Stop'

# The current native binaries use the MSVC v14.44 (Visual Studio 2022) toolset or earlier.
$minimumVersion = [version]'14.44'
$registryPath = 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64'
$requiredDlls = 'msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'vcomp140.dll'

function Get-VcRuntimeVersion {
    $runtime = Get-ItemProperty -LiteralPath $registryPath -ErrorAction SilentlyContinue
    $version = $null
    if ($runtime.Installed -eq 1 -and [version]::TryParse(([string]$runtime.Version).TrimStart('v'), [ref]$version)) {
        return $version
    }
    return [version]'0.0'
}

function Test-VcRuntime {
    if ((Get-VcRuntimeVersion) -lt $minimumVersion) { return $false }
    foreach ($dll in $requiredDlls) {
        if (!(Test-Path -LiteralPath (Join-Path ([Environment]::SystemDirectory) $dll) -PathType Leaf)) {
            return $false
        }
    }
    return $true
}

$download = $null
try {
    if (Test-VcRuntime) {
        Write-Output 'Microsoft Visual C++ x64 runtime is already installed.'
        exit 0
    }

    $url = 'https://aka.ms/vc14/vc_redist.x64.exe'
    $download = Join-Path ([IO.Path]::GetTempPath()) ("peramo-vc-redist-x64-" + [Guid]::NewGuid().ToString('N') + '.exe')
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -Uri $url -OutFile $download -UseBasicParsing -TimeoutSec 90

    $signature = Get-AuthenticodeSignature -LiteralPath $download
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.GetNameInfo('SimpleName', $false) -ne 'Microsoft Corporation') {
        throw 'The downloaded Visual C++ redistributable has an invalid Microsoft signature.'
    }

    $action = '/install'
    $installedVersion = Get-VcRuntimeVersion
    if ($installedVersion -ge $minimumVersion -and $installedVersion -eq (Get-Item -LiteralPath $download).VersionInfo.FileVersionRaw) {
        $action = '/repair'
    }
    $process = Start-Process -FilePath $download -Verb RunAs -ArgumentList $action, '/quiet', '/norestart' -Wait -PassThru
    if ($process.ExitCode -in 1641, 3010) {
        Write-Output 'Microsoft Visual C++ x64 runtime installed. Restart Windows to finish.'
        exit 3010
    }
    if (!(Test-VcRuntime)) {
        throw "The Visual C++ x64 runtime is still unavailable (installer exit code $($process.ExitCode))."
    }
    Write-Output 'Microsoft Visual C++ x64 runtime is ready.'
} catch {
    Write-Output $_.Exception.Message
    exit 1
} finally {
    if ($download) {
        Remove-Item -LiteralPath $download -ErrorAction SilentlyContinue
    }
}
