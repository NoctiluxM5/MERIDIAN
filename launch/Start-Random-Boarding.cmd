@echo off
setlocal
set "APP=%~dp0..\runtime\MERIDIAN.exe"
if not exist "%APP%" goto missing
if not exist "%~dp0..\runtime\resources\app\src\main.cjs" goto missing
start "" /D "%~dp0..\runtime" "%APP%" --windowed --demo --desktop-only --random-boarding
exit /b 0
:missing
echo MERIDIAN 1.6.2-dev files are missing. Extract the entire ZIP to a local folder first.
pause
exit /b 1
