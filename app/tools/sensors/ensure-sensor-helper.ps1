# Ensure the read-only elevated sensor bridge is alive.
# It writes tools\sensors\runtime\sensor-live.json once per second with CPU temp / package power / CPU fan RPM.
# The bridge only reads sensors. It does not change fan curves, clocks, voltages or any firmware setting.
param([int]$OwnerId = 0, [Guid]$ControlId = [Guid]::Empty,
      [switch]$Restart, [switch]$CheckOnly, [switch]$AtLogin)
$ErrorActionPreference = 'Stop'

# The desktop app reads a small, fixed vocabulary. A closed pipe must never
# prevent supervision or leave an owned helper running when the app exits.
function Send-BridgeStatus([string]$message) {
    if (!$OwnerId) { return }
    try {
        [Console]::Out.WriteLine('SENSOR/1 ' + $message)
        [Console]::Out.Flush()
    } catch {}
}

function Get-BridgeErrorCode($exception) {
    # Do not send raw exception text (it may contain a path or a user name).
    while ($null -ne $exception) {
        if ($exception.NativeErrorCode -gt 0) { return [int]$exception.NativeErrorCode }
        # HRESULT_FROM_WIN32, including wrapped ShellExecute failures.
        if (($exception.HResult -shr 16) -eq -32761) { return ($exception.HResult -band 65535) }
        $exception = $exception.InnerException
    }
    return 0
}

function Get-BridgeZone {
    # Presence of a download marker is context only. Never change the file,
    # copy the referring URL to logs, or infer a Windows policy decision.
    try {
        $streams = @(Get-Item -LiteralPath $exe -Stream '*' -ErrorAction Stop)
        if (!$streams.Count) { return 'unknown' }
        if ($streams.Stream -notcontains 'Zone.Identifier') { return 'local' }
        foreach ($line in (Get-Content -LiteralPath $exe -Stream Zone.Identifier -TotalCount 16 -ErrorAction Stop)) {
            if ($line -match '^\s*ZoneId\s*=\s*([34])\s*$') { return 'internet' }
            if ($line -match '^\s*ZoneId\s*=\s*[012]\s*$') { return 'local' }
        }
    } catch {}
    return 'unknown'
}

# Check portable files once per launch, never in the sampling loop. A checksum
# catches damaged/mixed extractions. Publisher identity is a separate check.
function Get-BridgeIntegrity {
    if (![IO.File]::Exists($exe)) { return 3 }
    $folder = $PSScriptRoot.Replace('\','/')
    $prefix = 'runtime/resources/app/tools/sensors/'
    if (!($folder + '/').EndsWith('/' + $prefix, [StringComparison]::OrdinalIgnoreCase)) {
        # A source checkout has no distribution manifest.
        if ($CheckOnly) { return 10 }
        return 0
    }
    $hash = [Security.Cryptography.SHA256]::Create()
    try {
        $root = $folder.Substring(0, $folder.Length + 1 - $prefix.Length)
        $manifest = [IO.FileInfo]::new($root + 'INTEGRITY-SHA256.txt')
        if (!$manifest.Exists -or $manifest.Length -gt 4194304 -or
            ($manifest.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return 10 }
        $expected = @{}
        foreach ($line in [IO.File]::ReadLines($manifest.FullName)) {
            if ($line -notmatch '^([0-9a-f]{64})  (.+)$') { return 10 }
            $key = $Matches[2]
            if (!$key.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) { continue }
            $name = $key.Substring($prefix.Length)
            if ($name -ne 'ensure-sensor-helper.ps1' -and $name -notlike 'runtime/*') { continue }
            if ($expected.ContainsKey($name)) { return 10 }
            $expected[$name] = $Matches[1]
        }
        foreach ($file in 'ensure-sensor-helper.ps1','runtime/SensorBridge.exe','runtime/LibreHardwareMonitorLib.dll') {
            if (!$expected.ContainsKey($file)) { return 10 }
        }
        # Walk actual files. Never open a path supplied by the manifest.
        $queue = [Collections.Queue]::new()
        $queue.Enqueue([IO.FileInfo]::new($PSCommandPath))
        $queue.Enqueue([IO.DirectoryInfo]::new($runtime))
        while ($queue.Count) {
            $item = $queue.Dequeue()
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { return 10 }
            if ($item -is [IO.DirectoryInfo]) {
                foreach ($entry in $item.GetFileSystemInfos()) { $queue.Enqueue($entry) }
                continue
            }
            $name = $item.FullName.Substring($folder.Length + 1).Replace('\','/')
            if (!$expected.ContainsKey($name)) {
                # Allow live reports, stop flags and logs, never extra code.
                if ($name -match '\.(exe|dll|config|manifest|sys)$') { return 10 }
                continue
            }
            $stream = $item.OpenRead()
            try { $digest = [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','') }
            finally { $stream.Dispose() }
            if ($digest -ne $expected[$name]) { return 10 }
            $expected.Remove($name)
        }
        if ($expected.Count) { return 10 }
        return 0
    } catch { return 10 }
    finally { $hash.Dispose() }
}

trap {
    Send-BridgeStatus ('error ' + (Get-BridgeErrorCode $_.Exception))
    exit 1
}
$runtime = Join-Path $PSScriptRoot 'runtime'
$exe = Join-Path $runtime 'SensorBridge.exe'
$live = Join-Path $runtime 'sensor-live.json'
if ($CheckOnly) {
    $code = Get-BridgeIntegrity
    if (!$code) { [Console]::Out.WriteLine('SENSOR/1 integrity ok') }
    else { [Console]::Out.WriteLine('SENSOR/1 integrity failed') }
    exit $code
}
Send-BridgeStatus 'preflight'
if ($OwnerId) {
    $owner = Get-Process -Id $OwnerId -ErrorAction SilentlyContinue
    if (!$owner) { exit 6 }
    $null = $owner.Handle
}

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

# Both editions and the manual command share this short launch lock. The
# bridge's own mutex only exists after the Windows prompt has been answered.
$launchLock = [System.Threading.Mutex]::new($false, 'Local\MERIDIAN.SensorBridge.Launch')
$acquired = $false
try {
    try { $acquired = $launchLock.WaitOne(0) }
    catch [System.Threading.AbandonedMutexException] {
        # WaitOne has transferred ownership. Recheck the process list below.
        $acquired = $true
    }
    if (!$acquired) {
        if (!$OwnerId) { Write-Host 'Another SensorBridge launch is in progress. Check the Windows prompt.' }
        exit 8
    }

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
        if (!$OwnerId) { Write-Host 'Another SensorBridge is running. Check the previous MERIDIAN folder or close that copy first.' }
        exit 8
    }

    $code = Get-BridgeIntegrity
    if ($code) {
        if (!$OwnerId) { Write-Host 'SensorBridge files are missing or inconsistent. Verify the download and extract to a new folder.' }
        exit $code
    }

    if ($OwnerId -or $AtLogin) {
        $zone = Get-BridgeZone
        Send-BridgeStatus ('trust ' + $zone + ' unknown')
        # A downloaded helper may need visible Windows interaction. End the
        # background request and release the lock until the user starts it.
        if ($AtLogin -and $zone -eq 'internet') { exit 11 }
    }
    if ($OwnerId) {
        # Certificate revocation checks can take much longer than a UAC prompt.
        # Publish a later update from a private runspace. Never wait for the
        # lookup on the launch path or synchronously dispose a running pipeline.
        try {
            $signature = [PowerShell]::Create()
            $null = $signature.AddScript({
                param($path, $zone)
                try {
                    $result = Get-AuthenticodeSignature -LiteralPath $path -ErrorAction Stop
                    $status = switch ($result.Status) {
                        'Valid' { 'valid' }
                        'NotSigned' { 'unsigned' }
                        default { 'other' }
                    }
                    [Console]::Out.WriteLine('SENSOR/1 trust ' + $zone + ' ' + $status)
                    [Console]::Out.Flush()
                } catch {}
            }).AddArgument($exe).AddArgument($zone)
            $lookup = $signature.BeginInvoke()
        } catch {}
        if ($owner.HasExited) { exit 6 }
    }

    try {
        Send-BridgeStatus 'requesting'
        $owned = Start-Process -FilePath $exe -WorkingDirectory $runtime -Verb RunAs -PassThru
    } catch {
        $code = Get-BridgeErrorCode $_.Exception
        Send-BridgeStatus ('error ' + $code)
        if ($code -eq 1223) { exit 4 }
        if ($code -in 786, 1260) { exit 9 }
        if ($code -in 2, 3) { exit 3 }
        exit 1
    }
    if ($null -eq $owned -or $owned.HasExited) { exit 5 }
    Send-BridgeStatus 'started'
} finally {
    try { if ($acquired) { $launchLock.ReleaseMutex() } }
    finally { $launchLock.Dispose() }
}

if ($OwnerId) {
    $request = Join-Path $runtime ('restart-' + $ControlId.ToString() + '.flag')
    $stop = Join-Path $runtime 'sensor-stop.flag'
    while (-not $owner.WaitForExit(500)) {
        if ($owned.HasExited) { exit 5 }
        if ($null -ne $lookup -and $lookup.IsCompleted) {
            try { $signature.Dispose() } catch {}
            $lookup = $null
        }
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
