@echo off
cd /d %~dp0
echo ===============================================================================
echo   RUNNING FLOW 09: AUDIT ATTENDANCE RULES (Zero OT & 15m Auto OUT Punch)
echo ===============================================================================
npx playwright test tests/Flows/09_audit_attendance_rules.spec.ts --headed
pause
