# Ensure the read-only elevated sensor bridge is alive.
# It writes tools\sensors\runtime\sensor-live.json once per second with CPU temp / package power / CPU fan RPM.
# The bridge only reads sensors. It does not change fan curves, clocks, voltages or any firmware setting.
param([int]$OwnerId = 0, [Guid]$ControlId = [Guid]::Empty, [switch]$Restart)
$ErrorActionPreference = 'Stop'
if ($OwnerId) {
    $owner = Get-Process -Id $OwnerId -ErrorAction SilentlyContinue
    if (!$owner) { exit 6 }
    $null = $owner.Handle
}
$runtime = Join-Path $PSScriptRoot 'runtime'
$exe = Join-Path $runtime 'SensorBridge.exe'
$live = Join-Path $runtime 'sensor-live.json'

function Test-FreshSensor([int]$maxAgeSeconds) {
    if (-not (Test-Path -LiteralPath $live)) { return $false }
    try {
        $age = ((Get-Date) - (Get-Item -LiteralPath $live).LastWriteTime).TotalSeconds
        if ([Math]::Abs($age) -gt $maxAgeSeconds) { return $false }
        $data = Get-Content -LiteralPath $live -Raw -Encoding UTF8 | ConvertFrom-Json
        $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $valid = ([double]$data.cpuTempC -gt 0 -or [double]$data.cpuPowerW -gt 0)
        return ($valid -and $data.ok -eq $true -and $data.at -and [Math]::Abs($nowMs - [long]$data.at) -le (1000 * $maxAgeSeconds))
    } catch { return $false }
}

if (!$Restart -and (Test-FreshSensor 5)) { exit 0 }

# Same-session bridges share a mutex, including ones in older extractions.
$session = (Get-Process -Id $PID).SessionId
$running = @(Get-Process -Name 'SensorBridge' -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $session })
if ($running.Count -gt 0) {
    if ($Restart -and $OwnerId) { exit 8 }
    $until = (Get-Date).AddSeconds(4)
    while ((Get-Date) -lt $until) {
        if (Test-FreshSensor 5) { exit 0 }
        Start-Sleep -Milliseconds 300
    }
    Write-Host 'Another SensorBridge is running. Check the previous MERIDIAN folder or close that copy first.'
    exit 8
}

if (-not (Test-Path -LiteralPath $exe)) {
    Write-Host 'SensorBridge.exe is missing. Re-extract the portable ZIP.'
    exit 3
}

try {
    # A single Windows UAC confirmation is needed after reboot / first launch.
    $owned = Start-Process -FilePath $exe -WorkingDirectory $runtime -Verb RunAs -WindowStyle Hidden -PassThru
} catch {
    if ($_.Exception.NativeErrorCode -eq 1223 -or $_.Exception.InnerException.NativeErrorCode -eq 1223) { exit 4 }
    exit 1
}
if ($OwnerId) {
    $request = Join-Path $runtime ('restart-' + $ControlId.ToString() + '.flag')
    $stop = Join-Path $runtime 'sensor-stop.flag'
    while (-not $owner.WaitForExit(500)) {
        if ($owned.HasExited) { exit 5 }
        if ($ControlId -eq [Guid]::Empty -or !(Test-Path -LiteralPath $request)) { continue }
        Remove-Item -LiteralPath $request -ErrorAction SilentlyContinue
        if ($owned.HasExited) { exit 5 }
        # Only ask the bridge we started to exit. Never kill by name or PID.
        [IO.File]::WriteAllText($stop, 'stop')
        if ($owned.WaitForExit(8000)) { exit 7 }
        # Keep supervising a slow driver. No second child while this one is alive.
    }
    if (!$owned.HasExited) { [IO.File]::WriteAllText($stop, 'stop') }
    exit 0
}

$until = (Get-Date).AddSeconds(15)
while ((Get-Date) -lt $until) {
    if (Test-FreshSensor 5) { exit 0 }
    Start-Sleep -Milliseconds 300
}
# The helper uses a session-wide mutex. A bridge in a previous extraction can
# still be writing to the old folder. Do not stop or take over that process.
$session = (Get-Process -Id $PID).SessionId
$existing = @(Get-Process -Name 'SensorBridge' -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $session })
if ($existing.Count -gt 0) {
    Write-Host 'SensorBridge is running, but this folder has no fresh reading.'
    Write-Host 'After an upgrade, check the process path in Task Manager. If it is your older MERIDIAN helper, close it and run this command again.'
} else {
    Write-Host 'No sensor report within 15 seconds. Check the hardware driver and Windows permission prompt.'
}
exit 5
