@echo off
cd /d %~dp0
echo ===============================================================================
echo            RUNNING ALL 9 HRMS PLAYWRIGHT FLOW TEST SUITES
echo ===============================================================================
echo.
npx playwright test --headed
pause
