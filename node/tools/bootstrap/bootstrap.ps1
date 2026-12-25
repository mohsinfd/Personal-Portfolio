[CmdletBinding()]
param(
    [switch]$Offline
)

$ErrorActionPreference = "Stop"
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$manifest = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "config\toolchains\toolchain-manifest.json") | ConvertFrom-Json
$toolsRoot = Join-Path $repositoryRoot ".tools"
$cacheRoot = Join-Path $repositoryRoot ".cache\fnd002"
$null = New-Item -ItemType Directory -Force -Path $toolsRoot, $cacheRoot, (Join-Path $repositoryRoot ".cache\terraform-plugin-cache")
Add-Type -AssemblyName System.Net.Http

if (-not [Environment]::Is64BitOperatingSystem) {
    throw "Unsupported architecture: FND-002 accepts Windows x64 only."
}

$allowedHosts = @(
    "nodejs.org",
    "registry.npmjs.org",
    "github.com",
    "release-assets.githubusercontent.com",
    "objects.githubusercontent.com",
    "releases.hashicorp.com",
    "services.gradle.org"
)

function Assert-Sha256 {
    param([string]$Path, [string]$Expected)
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
    if ($actual -ne $Expected) {
        throw "SHA-256 mismatch for $([IO.Path]::GetFileName($Path)): expected $Expected, got $actual"
    }
}

function Get-StrictDownload {
    param([string]$Uri, [string]$Destination, [string]$ExpectedSha256)
    if (Test-Path -LiteralPath $Destination) {
        Assert-Sha256 -Path $Destination -Expected $ExpectedSha256
        return
    }
    if ($Offline) {
        throw "Offline cache miss: $([IO.Path]::GetFileName($Destination))"
    }
    $current = [Uri]$Uri
    for ($redirects = 0; $redirects -le 8; $redirects++) {
        if ($current.Scheme -ne "https" -or $allowedHosts -notcontains $current.Host) {
            throw "Unexpected download host or scheme: $current"
        }
        $response = $null
        for ($attempt = 1; $attempt -le 3; $attempt++) {
            $request = [Net.HttpWebRequest]::Create($current)
            $request.AllowAutoRedirect = $false
            $request.Method = "GET"
            try {
                $response = $request.GetResponse()
                break
            } catch {
                if ($attempt -eq 3) {
                    throw "Download request failed after 3 attempts for $current`: $($_.Exception.GetBaseException().Message)"
                }
                Start-Sleep -Milliseconds 250
            }
        }
        try {
            $status = [int]$response.StatusCode
            if ($status -ge 300 -and $status -lt 400) {
                $location = $response.Headers["Location"]
                if ([string]::IsNullOrWhiteSpace($location)) { throw "Redirect without Location: $current" }
                $redirect = [Uri]$location
                $current = if ($redirect.IsAbsoluteUri) { $redirect } else { [Uri]::new($current, $redirect) }
                continue
            }
            if ($status -lt 200 -or $status -ge 300) {
                throw "Download failed with HTTP $status`: $current"
            }
            $stream = $response.GetResponseStream()
            $file = [IO.File]::Create($Destination)
            try { $stream.CopyTo($file) } finally { $file.Dispose(); $stream.Dispose() }
            break
        } finally {
            if ($null -ne $response) { $response.Dispose() }
        }
    }
    if (-not (Test-Path -LiteralPath $Destination)) { throw "Too many redirects: $Uri" }
    Assert-Sha256 -Path $Destination -Expected $ExpectedSha256
}

function Expand-SafeZip {
    param([string]$Archive, [string]$Destination)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $destinationFull = [IO.Path]::GetFullPath($Destination + [IO.Path]::DirectorySeparatorChar)
    $zip = [IO.Compression.ZipFile]::OpenRead($Archive)
    try {
        foreach ($entry in $zip.Entries) {
            $candidate = [IO.Path]::GetFullPath((Join-Path $Destination $entry.FullName))
            if (-not $candidate.StartsWith($destinationFull, [StringComparison]::OrdinalIgnoreCase)) {
                throw "Archive traversal entry rejected: $($entry.FullName)"
            }
        }
    } finally {
        $zip.Dispose()
    }
    $null = New-Item -ItemType Directory -Force -Path $Destination
    [IO.Compression.ZipFile]::ExtractToDirectory($Archive, $Destination)
}

function Find-Artifact {
    param([string]$ToolId, [string]$Os)
    $tool = $manifest.tools | Where-Object { $_.id -eq $ToolId }
    if ($null -eq $tool) { throw "Missing tool manifest entry: $ToolId" }
    $artifact = $tool.artifacts | Where-Object { $_.os -eq $Os -or $_.os -eq "any" } | Select-Object -First 1
    if ($null -eq $artifact) { throw "Missing $Os artifact for $ToolId" }
    return $artifact
}

$nodeArtifact = Find-Artifact -ToolId "node" -Os "windows"
$javaArtifact = Find-Artifact -ToolId "java-temurin" -Os "windows"
$terraformArtifact = Find-Artifact -ToolId "terraform" -Os "windows"
$corepackArtifact = Find-Artifact -ToolId "corepack" -Os "any"
$pnpmArtifact = Find-Artifact -ToolId "pnpm" -Os "any"

$artifactSpecs = @(
    @{artifact=$nodeArtifact; file="node-v22.23.2-win-x64.zip"},
    @{artifact=$javaArtifact; file="temurin-21.0.11+10-windows-x64.zip"},
    @{artifact=$terraformArtifact; file="terraform-1.15.8-windows-x64.zip"},
    @{artifact=$corepackArtifact; file="corepack-0.35.0.tgz"},
    @{artifact=$pnpmArtifact; file="pnpm-11.4.0.tgz"}
)
foreach ($spec in $artifactSpecs) {
    Get-StrictDownload -Uri $spec.artifact.url -Destination (Join-Path $cacheRoot $spec.file) -ExpectedSha256 $spec.artifact.sha256
}

$nodeHome = Join-Path $toolsRoot "node"
if (-not (Test-Path -LiteralPath (Join-Path $nodeHome "node.exe"))) {
    $nodeExtract = Join-Path $toolsRoot "node-extract"
    Expand-SafeZip -Archive (Join-Path $cacheRoot "node-v22.23.2-win-x64.zip") -Destination $nodeExtract
    Move-Item -LiteralPath (Join-Path $nodeExtract "node-v22.23.2-win-x64") -Destination $nodeHome
}
$javaHome = Join-Path $toolsRoot "java"
if (-not (Test-Path -LiteralPath (Join-Path $javaHome "bin\java.exe"))) {
    $javaExtract = Join-Path $toolsRoot "java-extract"
    Expand-SafeZip -Archive (Join-Path $cacheRoot "temurin-21.0.11+10-windows-x64.zip") -Destination $javaExtract
    $javaDirectory = Get-ChildItem -LiteralPath $javaExtract -Directory | Select-Object -First 1
    Move-Item -LiteralPath $javaDirectory.FullName -Destination $javaHome
}
$terraformHome = Join-Path $toolsRoot "terraform"
if (-not (Test-Path -LiteralPath (Join-Path $terraformHome "terraform.exe"))) {
    Expand-SafeZip -Archive (Join-Path $cacheRoot "terraform-1.15.8-windows-x64.zip") -Destination $terraformHome
}

$nodeExe = Join-Path $nodeHome "node.exe"
$npmCli = Join-Path $nodeHome "node_modules\npm\bin\npm-cli.js"
$corepackHome = Join-Path $toolsRoot "corepack"
$pnpmHome = Join-Path $toolsRoot "pnpm"
if (-not (Test-Path -LiteralPath (Join-Path $corepackHome "corepack.cmd"))) {
    & $nodeExe $npmCli install --global --prefix $corepackHome (Join-Path $cacheRoot "corepack-0.35.0.tgz") --ignore-scripts --offline --cache (Join-Path $cacheRoot "npm")
    if ($LASTEXITCODE -ne 0) { throw "Repository-local Corepack install failed." }
}
if (-not (Test-Path -LiteralPath (Join-Path $pnpmHome "pnpm.cmd"))) {
    & $nodeExe $npmCli install --global --prefix $pnpmHome (Join-Path $cacheRoot "pnpm-11.4.0.tgz") --ignore-scripts --offline --cache (Join-Path $cacheRoot "npm")
    if ($LASTEXITCODE -ne 0) { throw "Repository-local pnpm install failed." }
}

$env:JAVA_HOME = $javaHome
$env:NYAYA_NODE = $nodeExe
$env:NYAYA_COREPACK = Join-Path $corepackHome "node_modules\corepack\dist\corepack.js"
$env:NYAYA_PNPM = Join-Path $pnpmHome "node_modules\pnpm\bin\pnpm.mjs"
$env:NYAYA_JAVA = Join-Path $javaHome "bin\java.exe"
$env:NYAYA_TERRAFORM = Join-Path $terraformHome "terraform.exe"
$env:NYAYA_BOOTSTRAP_OFFLINE = if ($Offline) { "1" } else { "0" }
$env:NYAYA_LOCAL_PATH = (($nodeHome, $corepackHome, $pnpmHome, (Join-Path $javaHome "bin"), $terraformHome, "$env:SystemRoot\System32", "$env:SystemRoot") -join [IO.Path]::PathSeparator)

& $nodeExe (Join-Path $repositoryRoot "tools\bootstrap\bootstrap.mjs")
if ($LASTEXITCODE -ne 0) { throw "FND-002 inner bootstrap failed." }
