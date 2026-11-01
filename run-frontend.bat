@echo off
title CloudClass - Vite Dev Server
echo ========================================================
echo Starting CloudClass Frontend Development Server...
echo ========================================================
echo.

set "LOCAL_NODE=C:\Users\Dell\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

cd /d "%~dp0frontend"

if exist "%LOCAL_NODE%" (
    echo Using detected Node runtime: %LOCAL_NODE%
    "%LOCAL_NODE%" "node_modules\vite\bin\vite.js" --host
) else (
    npm run dev
)

pause

