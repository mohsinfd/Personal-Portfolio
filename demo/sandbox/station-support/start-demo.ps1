[CmdletBinding()]
param([switch]$ConnectDevice)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
function Find-Tool([string]$Name, [string[]]$Candidates) {
    $found = Get-Command $Name -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }
    foreach ($candidate in $Candidates) { if (Test-Path -LiteralPath $candidate -PathType Leaf) { return (Resolve-Path -LiteralPath $candidate).Path } }
    throw "$Name is required. Install the runtime/tool separately; this script downloads nothing."
}
$nodePath = Find-Tool 'node' @("$repo/.tools/node/node.exe", "$repo/../nyaya-saathi/.tools/node/node.exe")
if ($ConnectDevice) {
    $adbPath = Find-Tool 'adb' @("$repo/.local/proto-act-001/android-sdk/windows-x64/platform-tools/adb.exe", "$repo/../nyaya-saathi/.local/proto-act-001/android-sdk/windows-x64/platform-tools/adb.exe")
    $devices = @(& $adbPath devices | Where-Object { $_ -match '^\S+\s+device\s*$' -and $_ -notmatch '^emulator-' } | ForEach-Object { ($_ -split '\s+')[0] })
    if ($devices.Count -ne 1) { throw 'Connect exactly one authorized physical Android device with USB debugging, then retry. No device was changed.' }
    & $adbPath -s $devices[0] reverse tcp:8787 tcp:8787
    if ($LASTEXITCODE -ne 0) { throw 'USB demo connection failed.' }
    Write-Output 'USB loopback connection ready. To disconnect: adb -s DEVICE_SERIAL reverse --remove tcp:8787'
}
$health = $null
try { $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8787/health' -TimeoutSec 3 -NoProxy } catch { }
if ($health) {
    if ($health.mode -ne 'synthetic-loopback-only' -or $health.version -ne 1) { throw 'Port 8787 is occupied by another service.' }
    Write-Output 'Existing synthetic demo service is ready at http://localhost:8787. Keep its terminal running.'
    exit 0
}
Write-Output 'Open http://localhost:8787 in a browser. Keep this terminal open; Ctrl+C stops the service.'
& $nodePath (Join-Path $PSScriptRoot 'server.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Demo service stopped with an error.' }
