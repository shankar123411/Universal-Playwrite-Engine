@echo off
title HRMS Organization Master Setup Playwright Automation Runner
color 0A
echo ========================================================================
echo   HRMS Phase 1: Organization Master Setup Playwright Automation Suites
echo ========================================================================
echo.
echo Running:
echo   [1] 01_master_create_flow.spec.ts
echo   [2] 02_master_search_update_delete_flow.spec.ts
echo.
npx playwright test tests/Flows/master_setup/ --headed
echo.
echo ========================================================================
echo   Automation Suite Finished.
echo ========================================================================
pause
