@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting 社小帮 server...
where node >nul 2>nul
if %errorlevel%==0 (
  node server.js
) else (
  "C:\Users\Lenovo\.workbuddy\binaries\node\versions\22.22.2\node.exe" server.js
)
pause
