# Ensure the read-only elevated sensor bridge is alive.
# It writes tools\sensors\runtime\sensor-live.json once per second with CPU temp / package power / CPU fan RPM.
# The bridge only reads sensors. It does not change fan curves, clocks, voltages or any firmware setting.
$ErrorActionPreference = 'Continue'
$runtime = Join-Path $PSScriptRoot 'runtime'
$exe = Join-Path $runtime 'SensorBridge.exe'
$live = Join-Path $runtime 'sensor-live.json'

function Test-FreshSensor([int]$maxAgeSeconds) {
    if (-not (Test-Path -LiteralPath $live)) { return $false }
    try {
        $age = ((Get-Date) - (Get-Item -LiteralPath $live).LastWriteTime).TotalSeconds
        if ($age -gt $maxAgeSeconds) { return $false }
        $data = Get-Content -LiteralPath $live -Raw -Encoding UTF8 | ConvertFrom-Json
        return ($data.ok -eq $true -and $data.at)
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
    Write-Host 'Sensor bridge process exists but its reading is stale; monitor will show -- for CPU temp/fan.'
    exit 0
}

if (-not (Test-Path -LiteralPath $exe)) {
    Write-Host 'Sensor bridge is not installed; monitor will show -- for CPU temp/fan.'
    exit 0
}

try {
    # A single Windows UAC confirmation is needed after reboot / first launch.
    Start-Process -FilePath $exe -Verb RunAs -WindowStyle Hidden | Out-Null
} catch {
    Write-Host 'Elevation was not confirmed. Monitor still runs; CPU temp/power/fan show -- until the sensor helper is allowed.'
    exit 0
}

$until = (Get-Date).AddSeconds(15)
while ((Get-Date) -lt $until) {
    if (Test-FreshSensor 5) { exit 0 }
    Start-Sleep -Milliseconds 300
}
Write-Host 'Sensor helper did not report within 15s; monitor will show -- for CPU temp/fan.'
exit 0
