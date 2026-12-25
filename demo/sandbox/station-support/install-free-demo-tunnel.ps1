[CmdletBinding()]
param()
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$pin = Get-Content -Raw -LiteralPath "$repo/config/dependencies/station-demo-tunnel.json" | ConvertFrom-Json
$folder = Join-Path $repo ".tools/cloudflared/$($pin.version)"
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$target = Join-Path $folder 'cloudflared.exe'
if (-not (Test-Path -LiteralPath $target)) {
    $temporary = Join-Path $folder ([Guid]::NewGuid().ToString('N') + '.download')
    Invoke-WebRequest -Uri $pin.url -OutFile $temporary
    if ((Get-Item -LiteralPath $temporary).Length -ne $pin.bytes -or (Get-FileHash -LiteralPath $temporary -Algorithm SHA256).Hash.ToLowerInvariant() -ne $pin.sha256) { throw 'Official tunnel download failed pinned size/SHA-256 verification. It was not executed.' }
    Move-Item -LiteralPath $temporary -Destination $target
}
if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $pin.sha256) { throw 'Existing tunnel binary does not match the recorded pin; not executed.' }
Write-Output "Verified cloudflared $($pin.version). No account or service installed."
Write-Output $target
