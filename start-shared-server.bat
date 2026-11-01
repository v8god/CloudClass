@echo off
title CloudClass - Unified Multi-Device Shared Server (Port 3000)
echo ========================================================
echo Starting CloudClass Multi-Device Shared Server...
echo ========================================================
echo.

set "LOCAL_NODE=C:\Users\Dell\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

cd /d "%~dp0"

if exist "%LOCAL_NODE%" (
    echo Using Node runtime: %LOCAL_NODE%
    "%LOCAL_NODE%" "backend\dist\server.js"
) else (
    node "backend\dist\server.js"
)

echo.
pause

