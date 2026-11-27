@echo off
cd /d %~dp0
echo ===============================================================================
echo   RUNNING FLOW 06: GRACE TIME (10M), LATE, EARLY GOING & OVERTIME SUITE
echo ===============================================================================
npx playwright test tests/Flows/06_grace_time_in_out_ot.spec.ts --headed
pause
