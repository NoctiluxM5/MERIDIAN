@echo off
setlocal
set "APP=%~dp0runtime\MERIDIAN.exe"
if not exist "%APP%" goto missing
if not exist "%~dp0runtime\resources\app\src\main.cjs" goto missing
start "" /D "%~dp0runtime" "%APP%" --demo --screen --random-boarding --desktop-only
exit /b 0
:missing
echo MERIDIAN 1.4.1 files are missing. Extract the entire ZIP to a local folder first.
pause
exit /b 1
