# Ensure the read-only elevated sensor bridge is alive.
# It writes tools\sensors\runtime\sensor-live.json once per second with CPU temp / package power / CPU fan RPM.
# The bridge only reads sensors. It does not change fan curves, clocks, voltages or any firmware setting.
param([int]$OwnerId = 0)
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
        return ($data.ok -eq $true -and $data.at -and [Math]::Abs($nowMs - [long]$data.at) -le (1000 * $maxAgeSeconds))
    } catch { return $false }
}

if (Test-FreshSensor 5) { exit 0 }

$running = @(Get-CimInstance Win32_Process -Filter "Name='SensorBridge.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -eq $exe })
if ($running.Count -gt 0) {
    $until = (Get-Date).AddSeconds(4)
    while ((Get-Date) -lt $until) {
        if (Test-FreshSensor 5) { exit 0 }
        Start-Sleep -Milliseconds 300
    }
    Write-Host 'SensorBridge is running but its data is stale. Check the sensor driver or restart this helper.'
    exit 2
}

if (-not (Test-Path -LiteralPath $exe)) {
    Write-Host 'SensorBridge.exe is missing. Re-extract the portable ZIP.'
    exit 3
}

try {
    # A single Windows UAC confirmation is needed after reboot / first launch.
    $owned = Start-Process -FilePath $exe -WorkingDirectory $runtime -Verb RunAs -WindowStyle Hidden -PassThru
    if ($OwnerId) {
        # Bind shutdown to this exact child. Never signal a pre-existing helper.
        while (-not $owner.WaitForExit(1000)) {
            if ($owned.HasExited) { exit 5 }
        }
        if (!$owned.HasExited) {
            [IO.File]::WriteAllText((Join-Path $runtime 'sensor-stop.flag'), 'stop')
        }
        exit 0
    }
} catch {
    Write-Host 'Elevation was not confirmed. Monitor still runs; CPU temp/power/fan show -- until the sensor helper is allowed.'
    exit 4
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
