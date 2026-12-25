@echo off
setlocal
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "READER=%~dp0..\runtime\resources\app\tools\frames\Meter.ps1"
if not exist "%READER%" goto missing
"%PS%" -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%READER%"
if errorlevel 1 pause
exit /b
:missing
echo Extract the complete folder to a local drive first.
pause
exit /b 1
