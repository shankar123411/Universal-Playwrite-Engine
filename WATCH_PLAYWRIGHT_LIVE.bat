@echo off
title Universal Playwright Engine - Live Visual Demo (Slow Motion)
cd /d "%~dp0Universal-Playwright-Engine"
set NODE_PATH=%~dp0HRMS_9_Test_Flows_Synced\node_modules
set SLOW_MO=450
set LIVE_VISUAL=1

echo ====================================================================
echo   Launching Chrome in Human-Watchable Slow-Motion Mode...
echo   Flow: Login -> 5 Staff CRUD -> Filter -> Leave Approval -> Payroll
echo ====================================================================
call "%~dp0HRMS_9_Test_Flows_Synced\node_modules\.bin\playwright.cmd" test tests/universal_demo_e2e.spec.ts --headed

echo.
echo Opening Playwright Visual HTML Report...
call "%~dp0HRMS_9_Test_Flows_Synced\node_modules\.bin\playwright.cmd" show-report
pause
