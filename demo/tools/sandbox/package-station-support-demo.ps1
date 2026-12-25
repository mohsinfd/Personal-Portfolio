[CmdletBinding()]
param()
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$latest = Join-Path $repo 'collaborator-demo/latest'
$metadata = Get-Content -Raw -LiteralPath (Join-Path $latest 'metadata.json') | ConvertFrom-Json
if ($metadata.version_name -ne '0.80.0-free-remote-demo') { throw 'Unexpected version; update the bounded bundle contract first.' }
$apk = Join-Path $latest $metadata.versioned_artifact
if ((Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant() -ne $metadata.sha256) { throw 'APK does not match generated metadata.' }
$stage = Join-Path $repo ('.local/station-support-package-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage, "$stage/sandbox/station-support", "$stage/config/dependencies", "$stage/evidence" -Force | Out-Null
foreach ($file in @($metadata.versioned_artifact, 'metadata.json', 'START-HERE.md', 'RELEASE-NOTES.md')) {
    Copy-Item -LiteralPath (Join-Path $latest $file) -Destination (Join-Path $stage $file)
}
foreach ($file in @('server.mjs','transport.mjs','app.mjs','index.html','style.css','README.md','start-demo.ps1','free-demo.mjs','start-free-demo.ps1','install-free-demo-tunnel.ps1')) {
    Copy-Item -LiteralPath (Join-Path $repo "sandbox/station-support/$file") -Destination "$stage/sandbox/station-support/$file"
}
Copy-Item -LiteralPath (Join-Path $repo 'collaborator-demo/evidence/STATION-FREE-REMOTE-VERIFICATION.md') -Destination "$stage/evidence/"
Copy-Item -LiteralPath (Join-Path $repo 'config/dependencies/station-demo-tunnel.json') -Destination "$stage/config/dependencies/"
$files = @(Get-ChildItem -LiteralPath $stage -File -Recurse | Sort-Object FullName | ForEach-Object {
    [ordered]@{ path = [IO.Path]::GetRelativePath($stage,$_.FullName).Replace('\','/'); bytes = $_.Length; sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
})
$manifest = [ordered]@{
    generator = 'tools/sandbox/package-station-support-demo.ps1'
    source_commit = (& git -C $repo rev-parse HEAD).Trim()
    mode = 'synthetic-laptop-hosted-free-temporary-https-not-independent-cloud'
    apk = $metadata.versioned_artifact
    files = $files
}
[IO.File]::WriteAllText("$stage/bundle-manifest.json", ($manifest | ConvertTo-Json -Depth 6), [Text.UTF8Encoding]::new($false))
$archive = Join-Path $repo 'collaborator-demo/nyaya-saathi-collaborator-v0.80.0.zip'
Compress-Archive -LiteralPath @(Get-ChildItem -LiteralPath $stage | ForEach-Object FullName) -DestinationPath $archive -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
    $names = @($zip.Entries | ForEach-Object { $_.FullName.Replace('\','/') })
    foreach ($file in @($metadata.versioned_artifact,'START-HERE.md','sandbox/station-support/server.mjs','sandbox/station-support/start-demo.ps1','bundle-manifest.json')) {
        if ($names -notcontains $file) { throw "Missing bundle entry: $file" }
    }
    if (@($names | Where-Object { $_ -match '(^|/)(\.local|node_modules)/|recovery.*\.txt$|sessions\.json$|\.keystore$' }).Count) { throw 'Unexpected private/test/runtime material in bundle.' }
} finally { $zip.Dispose() }
Write-Output "BUNDLE=$archive"
Write-Output "SHA256=$((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant())"
Write-Output "FILES=$($files.Count + 1)"
