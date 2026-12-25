[CmdletBinding()]
param([string]$Serial = 'emulator-5554')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Synthetic harness is emulator-only.' }
if ((& adb -s $Serial shell am get-current-user).Trim() -ne '0') { throw 'Requires foreground emulator user 0; does not switch users.' }
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$toolRepo = (Resolve-Path (Join-Path $repo '../nyaya-saathi')).Path
$sdk = Join-Path $toolRepo '.local/proto-act-001/android-sdk/windows-x64'
$java = Join-Path $toolRepo '.tools/java/bin'
$build = Join-Path $repo ('.local/next-visit-tests-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $build, "$build/generated", "$build/classes", "$build/dex" -Force | Out-Null
function Checked([string]$Name, [scriptblock]$Run) { & $Run; if ($LASTEXITCODE -ne 0) { throw "$Name failed: $LASTEXITCODE" } }
$previousJava = $env:JAVA_HOME
try {
    $env:JAVA_HOME = Split-Path $java -Parent
    Checked 'resources' { & "$sdk/build-tools/36.0.0/aapt2.exe" compile --dir "$repo/apps/android/src/main/res" -o "$build/resources.zip" }
    Checked 'link' { & "$sdk/build-tools/36.0.0/aapt2.exe" link -o "$build/test.apk" -I "$sdk/platforms/android-36/android.jar" --manifest "$PSScriptRoot/NextVisitTestManifest.xml" --java "$build/generated" --custom-package org.nyayasaathi.prototype.solod0 --min-sdk-version 26 --target-sdk-version 36 -A "$repo/apps/android/src/main/assets" "$build/resources.zip" }
    $files = @(Get-ChildItem "$repo/apps/android/src/main/java", "$build/generated" -Recurse -Filter '*.java' | ForEach-Object FullName)
    $files += "$PSScriptRoot/NextVisitAndroidTest.java"
    $arguments = @('--release', '8', '-encoding', 'UTF-8', '-classpath', ('"' + "$sdk/platforms/android-36/android.jar".Replace('\','/') + '"'), '-d', ('"' + "$build/classes".Replace('\','/') + '"'))
    $arguments += @($files | ForEach-Object { '"' + $_.Replace('\','/') + '"' })
    [IO.File]::WriteAllLines("$build/javac.args", $arguments, [Text.UTF8Encoding]::new($false))
    Checked 'compile actual classes' { & "$java/javac.exe" "@$build/javac.args" }
    Checked 'jar' { & "$java/jar.exe" --create --file "$build/classes.jar" -C "$build/classes" . }
    Checked 'dex' { & "$sdk/build-tools/36.0.0/d8.bat" --min-api 26 --output "$build/dex" "$build/classes.jar" }
    Checked 'package' { & "$java/jar.exe" --update --file "$build/test.apk" -C "$build/dex" classes.dex }
    Checked 'align' { & "$sdk/build-tools/36.0.0/zipalign.exe" -f 4 "$build/test.apk" "$build/aligned.apk" }
    Checked 'sign test identity' { & "$sdk/build-tools/36.0.0/apksigner.bat" sign --ks "$toolRepo/.local/proto-act-001/signing/ephemeral-debug.keystore" --ks-pass pass:android --out "$build/signed.apk" "$build/aligned.apk" }
    Checked 'install separate test app' { & adb -s $Serial install -r "$build/signed.apk" }
    $remote = '/sdcard/Android/data/org.nyayasaathi.testing.nextvisit/files/result.txt'
    Checked 'clear prior synthetic result marker only' { & adb -s $Serial shell rm -f $remote }
    Checked 'launch' { & adb -s $Serial shell am start --user 0 -W -n org.nyayasaathi.testing.nextvisit/org.nyayasaathi.prototype.solod0.NextVisitAndroidTest }
    $result = ''
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        $result = (& adb -s $Serial shell cat $remote 2>&1) -join "`n"
        if ($result -match '^(PASS|FAIL) ') { break }
        Start-Sleep -Milliseconds 500
    }
    Write-Output $result
    if ($result -notmatch '^PASS NEXT_VISIT_ANDROID_ASSERTIONS=') { throw 'Actual Android next-visit assertions failed.' }
    [xml]$en = Get-Content -Raw "$repo/apps/android/src/main/res/values/strings_next_visit.xml"
    [xml]$hi = Get-Content -Raw "$repo/apps/android/src/main/res/values-hi/strings_next_visit.xml"
    if (@(Compare-Object @($en.resources.string.name) @($hi.resources.string.name)).Count -ne 0) { throw 'Resource mismatch.' }
    foreach ($item in $hi.resources.string) { if ([string]::IsNullOrWhiteSpace($item.InnerText)) { throw 'Empty Hindi value.' } }
    $activity = Get-Content -Raw "$repo/apps/android/src/main/java/org/nyayasaathi/prototype/solod0/NextVisitActivity.java"
    foreach ($required in @('FLAG_SECURE', 'setSaveEnabled(false)', 'IME_FLAG_NO_PERSONALIZED_LEARNING', 'OPEN_PRIVATE_VAULT', 'consumeResult', 'store.replaceIfCurrent(expected, replacement)', 'if (!example && !external)', 'if (!current(token)) return;', 'protected void onPause()')) {
        if (-not $activity.Contains($required)) { throw "Missing privacy wiring: $required" }
    }
    foreach ($forbidden in @('Log.', 'ACTION_SEND', 'putString(', 'requestPermissions(', 'getSharedPreferences(', 'ClipboardManager')) {
        if ($activity.Contains($forbidden)) { throw "Unexpected private data path: $forbidden" }
    }
    Write-Output "RESOURCE_PARITY=$(@($en.resources.string).Count); PRIVACY_WIRING=PASS; TEST_APK=$build/signed.apk"
} finally { $env:JAVA_HOME = $previousJava }
