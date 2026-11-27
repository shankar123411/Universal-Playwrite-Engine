@echo off
title Universal Playwright Engine - Live Visual Demo
cd /d "%~dp0Universal-Playwright-Engine"
set NODE_PATH=%~dp0HRMS_9_Test_Flows_Synced\node_modules
set SLOW_MO=900

echo ========================================================
echo   Launching Chrome in Slow-Motion Live Mode...
echo   Watch: Login -> Create -> Search -> Update -> Delete
echo ========================================================
call "%~dp0HRMS_9_Test_Flows_Synced\node_modules\.bin\playwright.cmd" test tests/universal_demo_e2e.spec.ts --headed

echo.
echo Opening Playwright Visual HTML Report...
call "%~dp0HRMS_9_Test_Flows_Synced\node_modules\.bin\playwright.cmd" show-report
pause
