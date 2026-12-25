param(
    [Parameter(Mandatory = $true)]
    [string] $AdbPath,

    [Parameter(Mandatory = $true)]
    [string] $ArgumentsBase64,

    [ValidateRange(1, 120)]
    [int] $TimeoutSeconds = 20
)

$ErrorActionPreference = "Stop"
$stdoutPath = [System.IO.Path]::GetTempFileName()
$stderrPath = [System.IO.Path]::GetTempFileName()
$process = $null
$timedOut = $false

try {
    $argumentsJson = [System.Text.Encoding]::UTF8.GetString(
        [System.Convert]::FromBase64String($ArgumentsBase64)
    )
    $arguments = @((ConvertFrom-Json -InputObject $argumentsJson) | ForEach-Object { [string] $_ })
    $process = Start-Process `
        -FilePath $AdbPath `
        -ArgumentList $arguments `
        -WindowStyle Hidden `
        -RedirectStandardOutput $stdoutPath `
        -RedirectStandardError $stderrPath `
        -PassThru

    if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
        $timedOut = $true
        & taskkill.exe /PID $process.Id /T /F *> $null
        $process.WaitForExit()
    }

    [Console]::Out.Write([System.IO.File]::ReadAllText($stdoutPath))
    [Console]::Error.Write([System.IO.File]::ReadAllText($stderrPath))

    if ($timedOut) {
        exit 124
    }
    exit $process.ExitCode
}
finally {
    if ($process -and -not $process.HasExited) {
        & taskkill.exe /PID $process.Id /T /F *> $null
    }
    Remove-Item -LiteralPath $stdoutPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $stderrPath -Force -ErrorAction SilentlyContinue
}
