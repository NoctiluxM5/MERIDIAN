# Exercise the delivered binaries in a fresh, disposable Windows runner.
[CmdletBinding()]
param([Parameter(Mandatory)][string] $Root)
$ErrorActionPreference = 'Stop'
if (!$IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Use a fresh GitHub-hosted Windows runner'
}
$Root = (Resolve-Path -LiteralPath $Root).Path
$launcher = Join-Path $Root 'MERIDIAN.exe'
$runtime = Join-Path $Root 'runtime\MERIDIAN.exe'
$roaming = [Environment]::GetFolderPath('ApplicationData')
$meta = Get-Content -Raw -LiteralPath (Join-Path $Root 'runtime\resources\app\package.json') | ConvertFrom-Json
$version = $meta.version
$product = $meta.productName
$isPerf = $product -eq 'MERIDIAN Performance'
if (!$isPerf -and $product -ne 'MERIDIAN') { throw 'Unexpected product' }
$profileName = if ($isPerf) { $product } else { 'MERIDIAN Flight Instruments' }
$settingsDir = Join-Path $roaming $profileName
$demoScript = if ($isPerf) { 'Tools\Start-System-Demo.cmd' } else { 'Tools\Start-Full-Demo.cmd' }
$liveMode = if ($isPerf) { 'system' } else { 'sc' }
$log = Join-Path $settingsDir 'monitor.log'
if ((Test-Path -LiteralPath $settingsDir) -or (Test-Path -LiteralPath (Join-Path $roaming 'StarDeck Signal v3 Portable'))) {
    throw 'Refusing to use an existing profile'
}

$info = [Diagnostics.FileVersionInfo]::GetVersionInfo($launcher)
$numeric = ($version -replace '-dev$', '') + '.0'
if ($info.ProductVersion -ne $version -or $info.FileVersion -ne $numeric -or
    $info.ProductName -ne 'MERIDIAN' -or $info.FileDescription -ne "$product $version" -or $info.IsPreRelease -ne $version.EndsWith('-dev')) {
    throw "Incorrect Win32 version resources ($($info.ProductVersion), $($info.FileVersion), $($info.IsPreRelease))"
}
Write-Host "Windows resources OK ($version, $numeric, prerelease=$($info.IsPreRelease))"
$check = & (Join-Path $Root 'Tools\Check-Startup.cmd') --no-pause
if ($LASTEXITCODE -ne 0 -or !($check -match '^OK  [1-9][0-9]* files') -or !($check -match '^SENSOR/1 integrity ok') -or !($check -match '^Frame reader  OK')) { throw 'Check-Startup.cmd failed' }
Write-Host 'Tools/Check-Startup.cmd and frame reader compilation OK'

function Get-PortableProcess {
    Get-Process -Name MERIDIAN -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $runtime }
}

function Test-PortableWindow([string] $TitlePattern, [string] $Mode) {
    if ($Mode -eq 'demo') {
        & (Join-Path $Root $demoScript)
        if ($LASTEXITCODE -ne 0) { throw 'Demo shortcut failed' }
    } elseif ($Mode -eq 'monitor') {
        # Use the real Windows login arguments without registering a login item.
        Start-Process -FilePath $runtime -ArgumentList '--meridian-launcher','--meridian-login' -WorkingDirectory (Split-Path $runtime)
    } else {
        $bootstrap = Start-Process -FilePath $launcher -WorkingDirectory $Root -PassThru
        if (!$bootstrap.WaitForExit(15000) -or $bootstrap.ExitCode -ne 0) { throw 'Native launcher failed' }
    }

    $timer = [Diagnostics.Stopwatch]::StartNew()
    $titles = @()
    while ($timer.Elapsed.TotalSeconds -lt 40) {
        Start-Sleep -Milliseconds 400
        $windows = @(Get-PortableProcess | Where-Object { $_.MainWindowHandle -ne 0 })
        if ($windows) { $titles = $windows.MainWindowTitle }
        $window = $windows | Where-Object {
            $_.MainWindowTitle.Contains("$product $version") -and $_.MainWindowTitle -match $TitlePattern
        } | Select-Object -First 1
        if (!$window) { continue }
        Start-Sleep -Seconds 3
        $window.Refresh()
        if ($window.HasExited -or !$window.Responding -or $window.MainWindowTitle -notmatch $TitlePattern) {
            throw "Unresponsive $Mode window"
        }
        $events = if (Test-Path -LiteralPath $log) { Get-Content -Raw -LiteralPath $log } else { '' }
        if ($events -match 'preload failed|renderer (error|stopped)|startup (Error|TypeError)') {
            throw "Renderer or startup error in $Mode"
        }
        if ($Mode -in @('monitor','demo') -and $events -notmatch "display window / $Mode") {
            throw "Missing dashboard load event for $Mode"
        }
        Write-Host "Windows launch OK ($Mode) $($window.MainWindowTitle)"
        if ($Mode -eq 'settings') {
            if (!$window.CloseMainWindow() -or $window.WaitForExit(2000)) { throw 'Closing settings quit the tray app' }
            $window.Refresh()
            if ($window.MainWindowHandle -ne 0) { throw 'Unexpected window after closing settings' }
            return
        }
        if (!$window.CloseMainWindow() -or !$window.WaitForExit(15000)) { throw "Failed to quit $Mode" }
        return
    }
    throw "Missing $Mode window. Observed titles: $titles"
}

try {
    Test-PortableWindow 'Dashboard setup|启动设置' 'setup'
    # Model a returning desktop user. Never use a real game, login or pairing secret.
    @{launcherSetup=1;desktop=$true;mobile=$false;target='window';fullMode=$liveMode;trayLanguage='en'} |
        ConvertTo-Json | Set-Content -Encoding utf8NoBOM -LiteralPath (Join-Path $settingsDir 'display.json')
    Test-PortableWindow '\bLIVE$' 'monitor'
    Test-PortableWindow '\bDEMO$' 'demo'
    # Mobile only, no trust record. A manual launch must still open settings,
    # without a QR window on top. Closing it must leave the tray app alive.
    @{launcherSetup=1;desktop=$false;mobile=$true;fullMode=$liveMode;trayLanguage='en'} |
        ConvertTo-Json | Set-Content -Encoding utf8NoBOM -LiteralPath (Join-Path $settingsDir 'display.json')
    Test-PortableWindow 'Dashboard settings' 'settings'
} finally {
    Get-PortableProcess | Stop-Process -Force -ErrorAction SilentlyContinue
}
