@echo off
title CloudClass - Automated Test Suite
echo ========================================================
echo Running CloudClass Backend Vitest Suite (88 Tests)...
echo ========================================================
echo.

set "LOCAL_NODE=C:\Users\Dell\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

cd /d "%~dp0backend"

if exist "%LOCAL_NODE%" (
    echo Using detected Node runtime: %LOCAL_NODE%
    "%LOCAL_NODE%" "node_modules\vitest\vitest.mjs" run
) else (
    npm test
)

echo.
pause

