[CmdletBinding()]
param([string]$Serial = 'emulator-5554')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Synthetic interop harness is emulator-only.' }
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$toolRepo = (Resolve-Path (Join-Path $repo '../nyaya-saathi')).Path
$sdk = Join-Path $toolRepo '.local/proto-act-001/android-sdk/windows-x64'
$java = Join-Path $toolRepo '.tools/java/bin'
$adbPath = Join-Path $sdk 'platform-tools/adb.exe'
if ((& $adbPath -s $Serial shell am get-current-user).Trim() -ne '0') { throw 'Requires foreground emulator user 0.' }
$build = Join-Path $repo ('.local/station-interop-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $build, "$build/assets", "$build/generated", "$build/classes", "$build/dex" -Force | Out-Null
function Checked([string]$Name, [scriptblock]$Run) { & $Run; if ($LASTEXITCODE -ne 0) { throw "$Name failed: $LASTEXITCODE" } }
$previousJava = $env:JAVA_HOME
try {
    $env:JAVA_HOME = Split-Path $java -Parent
    Checked 'WebCrypto fixture' { node "$PSScriptRoot/verify-station-transport-interop.mjs" create "$build/assets" }
    Checked 'resources' { & "$sdk/build-tools/36.0.0/aapt2.exe" compile --dir "$repo/apps/android/src/main/res" -o "$build/resources.zip" }
    Checked 'link' { & "$sdk/build-tools/36.0.0/aapt2.exe" link -o "$build/test.apk" -I "$sdk/platforms/android-36/android.jar" --manifest "$PSScriptRoot/StationTransportTestManifest.xml" --java "$build/generated" --custom-package org.nyayasaathi.prototype.solod0 --min-sdk-version 26 --target-sdk-version 36 -A "$build/assets" "$build/resources.zip" }
    $files = @(Get-ChildItem "$repo/apps/android/src/main/java", "$build/generated" -Recurse -Filter '*.java' | ForEach-Object FullName)
    $files += "$PSScriptRoot/StationTransportAndroidTest.java"
    $arguments = @('--release', '8', '-encoding', 'UTF-8', '-classpath', ('"' + "$sdk/platforms/android-36/android.jar".Replace('\','/') + '"'), '-d', ('"' + "$build/classes".Replace('\','/') + '"'))
    $arguments += @($files | ForEach-Object { '"' + $_.Replace('\','/') + '"' })
    [IO.File]::WriteAllLines("$build/javac.args", $arguments, [Text.UTF8Encoding]::new($false))
    Checked 'compile actual classes' { & "$java/javac.exe" "@$build/javac.args" }
    Checked 'jar' { & "$java/jar.exe" --create --file "$build/classes.jar" -C "$build/classes" . }
    Checked 'dex' { & "$sdk/build-tools/36.0.0/d8.bat" --min-api 26 --output "$build/dex" "$build/classes.jar" }
    Checked 'package' { & "$java/jar.exe" --update --file "$build/test.apk" -C "$build/dex" classes.dex }
    Checked 'align' { & "$sdk/build-tools/36.0.0/zipalign.exe" -f 4 "$build/test.apk" "$build/aligned.apk" }
    Checked 'sign test identity' { & "$sdk/build-tools/36.0.0/apksigner.bat" sign --ks "$toolRepo/.local/proto-act-001/signing/ephemeral-debug.keystore" --ks-pass pass:android --out "$build/signed.apk" "$build/aligned.apk" }
    Checked 'install separate test app' { & $adbPath -s $Serial install -r "$build/signed.apk" }
    $remote = '/sdcard/Android/data/org.nyayasaathi.testing.stationtransport/files'
    Checked 'clear isolated synthetic result marker' { & $adbPath -s $Serial shell rm -f "$remote/result.txt" }
    Checked 'launch' { & $adbPath -s $Serial shell am start --user 0 -W -n org.nyayasaathi.testing.stationtransport/org.nyayasaathi.prototype.solod0.StationTransportAndroidTest }
    $result = ''
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        $result = (& $adbPath -s $Serial shell cat "$remote/result.txt" 2>&1) -join "`n"
        if ($result -match '^(PASS|FAIL) ') { break }
        Start-Sleep -Milliseconds 500
    }
    if ($result -notmatch '^PASS ') { throw "Actual Android transport failed: $result" }
    Write-Output $result
    Checked 'get synthetic encrypted fixture' { & $adbPath -s $Serial pull "$remote/android.nsae" "$build/android.nsae" }
    Checked 'Android to WebCrypto' { node "$PSScriptRoot/verify-station-transport-interop.mjs" check "$build" }
    Write-Output "EVIDENCE=$build"
} finally { $env:JAVA_HOME = $previousJava }
