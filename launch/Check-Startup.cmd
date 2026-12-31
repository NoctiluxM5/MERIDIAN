@echo off
setlocal
chcp 65001 >nul
echo MERIDIAN 1.6.2-dev R2  /  Read-only startup check  /  只读启动检查
echo Keep this output private. It may include your user name and local paths.
echo 检查结果中可能包含用户名和本地路径，请勿公开粘贴。
set "MERIDIAN_CHECK_ROOT=%~dp0..\"
echo.
echo Folder permissions  /  目录权限
"%SystemRoot%\System32\icacls.exe" "%~dp0..\."
if exist "%~dp0..\runtime\MERIDIAN.exe" "%SystemRoot%\System32\icacls.exe" "%~dp0..\runtime\MERIDIAN.exe"
echo.
echo Checking all listed files  /  正在核对完整性清单
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $root=$env:MERIDIAN_CHECK_ROOT; $lines=[IO.File]::ReadAllLines($root+'INTEGRITY-SHA256.txt'); $seen=@{}; $sha=[Security.Cryptography.SHA256]::Create(); try { foreach ($line in $lines) { if ($line -notmatch '^([a-f0-9]{64})  (.+)$') {throw 'Invalid manifest'}; $want=$Matches[1]; $item=$Matches[2]; if ($item -match '(^/|:|\\|(^|/)\.\.(/|$))' -or $seen.ContainsKey($item)) {throw 'Invalid entry'}; $seen[$item]=$true; $f=[IO.File]::OpenRead($root+$item); try { $hash=[BitConverter]::ToString($sha.ComputeHash($f)).Replace('-','') } finally { $f.Dispose() }; if ($hash -ne $want) {throw ('Mismatch '+$item)} } } finally { $sha.Dispose() }; foreach ($file in 'MERIDIAN.exe','runtime/resources/app/src/setup-preload.cjs','runtime/resources/app/src/renderer/setup.html','runtime/resources/app/src/renderer/setup.js','runtime/MERIDIAN.exe','runtime/resources/app/package.json','runtime/resources/app/src/main.cjs') {if (!$seen.ContainsKey($file)) {throw 'Missing startup file'}}; [Console]::WriteLine('OK  '+$seen.Count+' files / 文件一致')"
if errorlevel 1 goto failed
echo.
echo Checking the SensorBridge bundle without starting the helper
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -File "%~dp0..\runtime\resources\app\tools\sensors\ensure-sensor-helper.ps1" -CheckOnly
if errorlevel 1 goto bridgecheck
echo.
echo Optional frame reader   /   仅编译检查可选帧率模块，不开始采集
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; try { Add-Type -LiteralPath (Join-Path $env:MERIDIAN_CHECK_ROOT 'runtime\resources\app\tools\frames\FrameReader.cs'); Write-Host 'Frame reader  OK' } catch { Write-Host $_.Exception.Message; exit 1 }"
if errorlevel 1 echo FPS helper unavailable. Basic system and flight instruments are still usable.
echo If startup still fails, try the original ZIP in a new writable local folder.
echo 如仍无法启动，请把原始 ZIP 完整解压到另一个可写的本地目录。
echo No permissions changed.  /  未修改任何权限。
if /i not "%~1"=="--no-pause" pause
exit /b 0
:bridgecheck
echo SensorBridge verification did not complete. Check the message above for a blocked script or a file mismatch.
echo 传感器检查未通过，请查看上方提示，区分脚本被系统策略阻止和文件不一致。请勿关闭系统防护。
if /i not "%~1"=="--no-pause" pause
exit /b 1
:failed
echo Check failed. Extract a fresh copy of the official ZIP and retry.
echo 检查未通过，请重新完整解压官方压缩包后重试。
if /i not "%~1"=="--no-pause" pause
exit /b 1
