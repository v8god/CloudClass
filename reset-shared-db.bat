@echo off
title CloudClass - Reset Shared Database
echo ========================================================
echo Resetting CloudClass Shared Database to Seed Baseline...
echo ========================================================
echo.

set "LOCAL_NODE=C:\Users\Dell\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

cd /d "%~dp0"

if exist "%LOCAL_NODE%" (
    "%LOCAL_NODE%" "backend\dist\scripts\resetDb.js"
) else (
    node "backend\dist\scripts\resetDb.js"
)

echo.
pause

