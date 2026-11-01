@echo off
title CloudClass - Build All (Frontend and Backend)
echo ========================================================
echo Building CloudClass Frontend and Backend for Production...
echo ========================================================
echo.

set "LOCAL_NODE=C:\Users\Dell\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

cd /d "%~dp0"

echo [1/2] Compiling Backend TypeScript...
if exist "%LOCAL_NODE%" (
    "%LOCAL_NODE%" "backend\node_modules\typescript\bin\tsc" -p backend
) else (
    npx tsc -p backend
)

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Backend compilation failed!
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/2] Building Frontend Production Bundle...
cd /d "%~dp0frontend"
if exist "%LOCAL_NODE%" (
    "%LOCAL_NODE%" "node_modules\vite\bin\vite.js" build
) else (
    npm run build
)

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Frontend build failed!
    pause
    exit /b %ERRORLEVEL%
)

cd /d "%~dp0"
echo.
echo ========================================================
echo Build Complete! Both Frontend and Backend are ready.
echo Run 'start-shared-server.bat' to start the application.
echo ========================================================
echo.
pause
