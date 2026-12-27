@echo off
setlocal
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "HELPER=%~dp0..\runtime\resources\app\tools\sensors\ensure-sensor-helper.ps1"
if not exist "%PS%" goto missing
if not exist "%HELPER%" goto missing
"%PS%" -NoProfile -ExecutionPolicy Bypass -File "%HELPER%"
if errorlevel 1 goto failed
exit /b 0
:missing
echo Optional SensorBridge helper is missing. Re-extract the full ZIP. BASIC mode still works without CPU temperature/power.
pause
exit /b 1
:failed
echo CPU readings are unavailable. Basic monitoring still works. See START-HERE.md.
pause
exit /b 1
