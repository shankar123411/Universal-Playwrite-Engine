================================================================================
          HRMS AUTOMATION PLAYWRIGHT TEST SUITE (ALL 9 FLOWS SYNCHRONIZED)
================================================================================

This package contains all 9 Playwright end-to-end automated test suites, fully
synchronized with HR's login-urls.ts configuration and relative fixture paths.

--------------------------------------------------------------------------------
TEST FLOWS INCLUDED:
--------------------------------------------------------------------------------
1. tests/Flows/01_employee_and_attendance_full_flow.spec.ts
   - Employee Register creation, branch mapping, and attendance baseline flow.

2. tests/Flows/02_biometric_dd_mm_yyyy_format.spec.ts
   - Admin Panel biometric upload with DD-MM-YYYY date format.

3. tests/Flows/03_biometric_yyyy_mm_dd_format.spec.ts
   - Admin Panel biometric upload with YYYY-MM-DD / MM/DD/YYYY format.

4. tests/Flows/04_branch_biometric_dd_mm_yyyy_format.spec.ts
   - Branch Login (/branch/login) biometric upload with DD-MM-YYYY format.

5. tests/Flows/05_branch_biometric_yyyy_mm_dd_format.spec.ts
   - Branch Login biometric upload with YYYY-MM-DD format.

6. tests/Flows/06_grace_time_in_out_ot.spec.ts (Master Grace Time Flow)
   - Step 1: Admin System Settings (Grace 10m, OT Min 10m) & DAT punch upload.
   - Step 2: Branch User Login (branch.north@masterhrms.example) -> Late Entry (11m), Early Going (26m), OT (30m & 10m) calculations verification.
   - Step 3: Exports Grace Time Attendance PDF Report.

7. tests/Flows/07_branch_north_grace_time.spec.ts
   - NORTH Branch specific shift (09:30 AM - 06:00 PM) calculations test.

8. tests/Flows/08_branch_south_grace_time.spec.ts
   - SOUTH Branch specific shift (08:00 AM - 04:00 PM) calculations test.

9. tests/Flows/09_audit_attendance_rules.spec.ts (Audit Controller Rules Flow)
   - Step 1: Admin System Settings -> Audit OUT Waiting Period = 15m, Grace = 10m, OT = 10m.
   - Step 2: Bulk Delete old records (Clean Table).
   - Step 3: Biometric Punch DAT Upload -> Verify Admin Real Overtime (30m).
   - Step 4: Audit Table (/admin/audit-attendances) -> Asserts Zero OT Rule (0 hrs 0 mins) & Auto OUT Punch (~05:56 PM).
   - Step 5: Exports Audit Attendance Rules PDF Report.

--------------------------------------------------------------------------------
HOW TO RUN:
--------------------------------------------------------------------------------
1. Run All 9 Tests:
   npx playwright test --headed
   (or double-click RUN_ALL_9_TESTS.bat)

2. Run Specific Test:
   npx playwright test tests/Flows/06_grace_time_in_out_ot.spec.ts --headed
   npx playwright test tests/Flows/09_audit_attendance_rules.spec.ts --headed
================================================================================
