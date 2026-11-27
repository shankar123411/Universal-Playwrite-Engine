@echo off
cd /d %~dp0
echo ===============================================================================
echo   RUNNING FLOWS 07 & 08: NORTH & SOUTH BRANCH SHIFTS SUITES
echo ===============================================================================
npx playwright test tests/Flows/07_branch_north_grace_time.spec.ts tests/Flows/08_branch_south_grace_time.spec.ts --headed
pause
