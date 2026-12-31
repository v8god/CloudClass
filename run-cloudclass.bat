@echo off
setlocal
title CloudClass

pushd "%~dp0" || exit /b 1

where node.exe >nul 2>&1
if errorlevel 1 goto :missing_runtime
where npm.cmd >nul 2>&1
if errorlevel 1 goto :missing_runtime
node --no-warnings -e "require('node:sqlite')" >nul 2>&1
if errorlevel 1 goto :missing_runtime

if not exist "backend\node_modules\typescript\bin\tsc" (
    echo Installing backend dependencies...
    call npm.cmd install --prefix backend
    if errorlevel 1 goto :failed
)
if not exist "frontend\node_modules\vite\bin\vite.js" (
    echo Installing frontend dependencies...
    call npm.cmd install --prefix frontend
    if errorlevel 1 goto :failed
)

echo Building CloudClass backend...
call npm.cmd run build --prefix backend
if errorlevel 1 goto :failed
echo Building CloudClass frontend...
call npm.cmd run build --prefix frontend
if errorlevel 1 goto :failed

if not defined PORT set "PORT=3000"
echo.
echo Starting CloudClass at http://localhost:%PORT%/
echo Keep this window open. Press Ctrl+C to stop the server.
rem Open the browser once the server responds.
start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "$url = 'http://localhost:%PORT%/'; for ($i = 0; $i -lt 60; $i++) { try { $null = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2; Start-Process $url; exit 0 } catch { Start-Sleep -Seconds 1 } }"
node "backend\dist\server.js"
set "RESULT=%ERRORLEVEL%"
echo.
echo CloudClass stopped.
popd
pause
exit /b %RESULT%

:missing_runtime
echo.
echo Node.js with npm and built-in SQLite is required. Install Node.js 22.13 or newer, then run this file again.
goto :failed

:failed
echo.
echo CloudClass could not start. Check the messages above.
popd
pause
exit /b 1
