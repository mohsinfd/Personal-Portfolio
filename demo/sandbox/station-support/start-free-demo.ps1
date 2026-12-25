[CmdletBinding()]
param()
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { $null }
if (-not $nodePath) {
    foreach ($candidate in @("$repo/.tools/node/node.exe", "$repo/../nyaya-saathi/.tools/node/node.exe")) {
        if (Test-Path -LiteralPath $candidate) { $nodePath = (Resolve-Path -LiteralPath $candidate).Path; break }
    }
}
if (-not $nodePath) { throw 'Node 22 is required. No tunnel started.' }
Write-Output 'Synthetic information only. Uses a free temporary Cloudflare connection; laptop must stay awake and online.'
& $nodePath (Join-Path $PSScriptRoot 'free-demo.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Temporary demo stopped with an error. No service/account was installed.' }
