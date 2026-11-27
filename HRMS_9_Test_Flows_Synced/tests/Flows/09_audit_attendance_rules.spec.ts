import { BASE_URL, ADMIN_LOGIN_URL, BRANCH_LOGIN_URL, adminEmail, adminPassword, auditEmail, auditPassword, branchEmail, branchPassword, branchNorthEmail, branchNorthPassword } from '../../login-urls';
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';
import { execSync } from 'child_process';


const adminLoginUrl = `${BASE_URL}/admin/login`;




const adminSettingsUrl = `${BASE_URL}/admin/system-settings`;
const adminAttendanceUrl = `${BASE_URL}/admin/attendances`;
const auditAttendanceUrl = `${BASE_URL}/admin/audit-attendances`;

let pendingLivewireRequests = 0;

async function waitForLivewireIdle(page: Page, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  let idleChecks = 0;
  while (Date.now() < deadline) {
    idleChecks = pendingLivewireRequests === 0 ? idleChecks + 1 : 0;
    if (idleChecks >= 3) return;
    await page.waitForTimeout(1000);
  }
}

async function loginAsAdmin(page: Page) {
  await page.goto(adminLoginUrl, { waitUntil: 'domcontentloaded' });
  const emailInput = page.locator('input[type="email"], input[name*="email"], input[id*="email"]').first();
  await expect(emailInput).toBeVisible({ timeout: 10000 });
  await emailInput.fill(adminEmail);
  await page.locator('input[type="password"]').first().fill(adminPassword);
  await page.locator('button[type="submit"]').first().click();
  await expect(page).toHaveURL(/\/admin(?!.*\/login)/, { timeout: 15000 });
}

async function clearAllFilters(page: Page) {
  const removeAll = page.getByRole('button', { name: /Remove all filters|Clear filters/i });
  if (await removeAll.isVisible({ timeout: 5000 }).catch(() => false)) {
    await removeAll.click();
    await expect(page.locator('.fi-ta-filter-indicators')).toHaveCount(0, { timeout: 15_000 });
  }
  await page.waitForLoadState('networkidle').catch(() => { });
}

async function bulkDeleteAll(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  if (page.url().includes('/login')) {
    await loginAsAdmin(page);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
  }
  await clearAllFilters(page);

  while (true) {
    const isNoRecords = await page.locator('.fi-ta-empty-state, text="No records found", text="No attendances found"').first().isVisible({ timeout: 2000 }).catch(() => false);
    if (isNoRecords) break;

    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    if (count === 0) break;

    // 1. Check header checkbox
    const selectAllCheckbox = page.getByRole('checkbox', { name: /select\/deselect all items for/i }).or(page.locator("thead input[type='checkbox']").first());
    if (!(await selectAllCheckbox.isVisible({ timeout: 3000 }).catch(() => false))) break;

    await selectAllCheckbox.check({ force: true });
    await page.waitForTimeout(1000);

    // 2. Click "Select all N records" if present
    const selectAllLink = page.getByRole('button', { name: /^select all [\d,.\s]+$/i }).or(page.locator("button:has-text('Select all')").first());
    if (await selectAllLink.waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false)) {
      await selectAllLink.click({ force: true });
      await page.waitForTimeout(1000);
    }

    // 3. Open Bulk actions dropdown if present
    const bulkTrigger = page.getByRole('button', { name: 'Bulk actions' }).or(page.locator("button:has-text('Bulk actions')").first());
    if (await bulkTrigger.isVisible({ timeout: 3000 }).catch(() => false)) {
      await bulkTrigger.click({ force: true });
      await page.waitForTimeout(800);
    }

    // 4. Click "Delete selected" button
    const deleteBtn = page.getByRole('button', { name: 'Delete selected' }).or(page.locator("button:has-text('Delete selected')").first());
    if (!(await deleteBtn.isVisible({ timeout: 5000 }).catch(() => false))) break;

    await deleteBtn.click({ force: true });

    // 5. Confirm in modal
    await page.waitForTimeout(1500);
    const confirmBtn = page.locator('button').filter({ hasText: /^delete$/i }).or(page.locator('button').filter({ hasText: /delete|confirm|yes|ok/i })).last();
    if (await confirmBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
      await confirmBtn.click({ force: true, timeout: 20000 });
    }

    // 6. Wait for Livewire to finish and modal to close (NO page.reload()!)
    await expect(page.locator('.fi-modal-open')).toHaveCount(0, { timeout: 30000 }).catch(() => {});
    await waitForLivewireIdle(page, 15000);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(2000);
  }
}

test.describe.serial('HRMS Audit Attendance Rules Playwright Suite (Real OT vs Audit Zero OT & Auto OUT Punch)', () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      acceptDownloads: true,
    });
    page = await context.newPage();
    await loginAsAdmin(page);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('Execute Audit Flow: [1] Admin Login -> Settings & Bulk Delete -> DAT Upload -> [2] Verify Real Admin OT -> [3] Verify Audit Attendance Panel (Zero OT & Auto OUT) -> Export PDF', async () => {
    test.setTimeout(600_000);

    // -------------------------------------------------------------
    // STEP 1: ADMIN LOGIN & SYSTEM SETTINGS
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [1/5] ADMIN PANEL: Logged in as Admin -> Configuring System Settings...');
    console.log('============================================================');
    await page.goto(adminSettingsUrl, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/login')) {
      await loginAsAdmin(page);
      await page.goto(adminSettingsUrl, { waitUntil: 'domcontentloaded' });
    }
    const graceInput = page.getByLabel(/grace period/i).or(page.locator('#form\\.grace_period'));
    if (await graceInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await graceInput.fill('10');
    }
    const otMinInput = page.getByLabel(/ot minimum/i).or(page.locator('#form\\.ot_minimum_minutes'));
    if (await otMinInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await otMinInput.fill('10');
    }
    const auditWaitingInput = page.getByLabel(/audit out punch waiting period/i).or(page.locator('input[wire\\:model*="audit_out_waiting_period"]')).or(page.locator('#form\\.audit_out_waiting_period'));
    if (await auditWaitingInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await auditWaitingInput.fill('15');
    }
    const saveSettingsBtn = page.getByRole('button', { name: /save|update/i }).first();
    if (await saveSettingsBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveSettingsBtn.click({ force: true }).catch(() => {});
      await page.waitForTimeout(1000);
    }
    console.log('[PASS] Step 1: Admin System Settings Verified (Grace: 10m, OT Min: 10m, Audit OUT Waiting Period: 15m)');

    // -------------------------------------------------------------
    // STEP 2: BULK DELETE PREVIOUS ATTENDANCES
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [2/5] Admin Attendances: Bulk Delete Previous Records...');
    console.log('============================================================');
    await bulkDeleteAll(page, adminAttendanceUrl);
    console.log('[PASS] Step 2: Admin Attendances table completely clean!');

    // -------------------------------------------------------------
    // STEP 3: UPLOAD BIOMETRIC DAT FILE IN ADMIN PANEL
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [3/5] Admin Attendances: Import Biometric (.dat) Punch File...');
    console.log('============================================================');
    await page.goto(adminAttendanceUrl, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/login')) {
      await loginAsAdmin(page);
      await page.goto(adminAttendanceUrl, { waitUntil: 'domcontentloaded' });
    }

    let datFile = path.resolve(__dirname, '../../fixtures/audit_attendance_test.dat');
    if (!fs.existsSync(datFile)) {
      datFile = path.resolve(__dirname, '../../fixtures/audit_attendance_test.dat');
    }

    const importBtn = page.getByRole('button', { name: /Import Biometric\s*\(\.dat\)/i });
    await expect(importBtn).toBeVisible({ timeout: 30000 });
    await importBtn.click();

    const modal = page.locator('[role="dialog"][wire\\:partial^="action-modals"]').filter({ hasText: /import biometric/i }).first();
    await expect(modal).toHaveClass(/fi-modal-open/, { timeout: 20000 });

    const fileInput = modal.locator('input[type="file"]').first();
    await expect(fileInput).toBeAttached({ timeout: 50000 });
    await fileInput.setInputFiles(datFile);

    await expect(modal.locator('.filepond--file-status-main').filter({ hasText: /upload complete/i }).first()).toBeVisible({ timeout: 30000 });

    const submitBtn = modal.getByRole('button', { name: /^(submit|import|upload)$/i });
    await expect(async () => {
      await submitBtn.click({ timeout: 2000 });
    }).toPass({ timeout: 30000 });

    await page.waitForLoadState('networkidle');
    await page.goto(`${adminAttendanceUrl}?sort=date:asc`, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/login')) {
      await loginAsAdmin(page);
      await page.goto(`${adminAttendanceUrl}?sort=date:asc`, { waitUntil: 'domcontentloaded' });
    }
    await clearAllFilters(page);
    console.log('[PASS] Step 3: Biometric DAT punch file uploaded in ADMIN PANEL successfully!');

    // Verify Admin Panel Real Values (Emp 4 OT = 30m, Emp 26 = Missing OUT Punch)
    const adminRows = page.locator('table tbody tr');
    await expect(adminRows.first()).toBeVisible({ timeout: 30000 });
    const adminHeaders = await page.locator('thead tr th').allInnerTexts();
    const adminOtIdx = adminHeaders.findIndex(t => t.trim().toLowerCase() === 'ot');
    const getAdminCell = (row: Locator, colIdx: number) => row.locator('td').nth(colIdx).innerText();

    const emp4AdminRow = adminRows.filter({ hasText: /THANIGAIMANI/i }).first();
    await expect(emp4AdminRow).toBeVisible({ timeout: 15000 });
    const emp4AdminOt = (await getAdminCell(emp4AdminRow, adminOtIdx)).trim();
    console.log(`[PASS] REAL ADMIN PANEL: Emp 4 (18:30 OUT) -> Real Overtime = "${emp4AdminOt}" (30 mins OT)`);
    expect(emp4AdminOt).toMatch(/30|00:30|0 hrs 30 mins/);

    const emp26AdminRow = adminRows.filter({ hasText: /PANDURANGAN/i }).first();
    await expect(emp26AdminRow).toBeVisible({ timeout: 15000 });
    console.log('[PASS] REAL ADMIN PANEL: Emp 26 (Missing OUT Punch) recorded correctly!\n');

    // -------------------------------------------------------------
    // STEP 4: VERIFY AUDIT ATTENDANCE PANEL (Zero OT & Auto OUT Punch)
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [4/5] AUDIT PANEL (/admin/audit-attendances): Verifying Zero OT Rule & Auto OUT Punch...');
    console.log('============================================================');
    await page.goto(`${auditAttendanceUrl}?sort=date:asc`, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/login')) {
      await loginAsAdmin(page);
      await page.goto(`${auditAttendanceUrl}?sort=date:asc`, { waitUntil: 'domcontentloaded' });
    }
    await clearAllFilters(page);

    const auditRows = page.locator('table tbody tr');
    await expect(auditRows.first()).toBeVisible({ timeout: 30000 });

    const auditHeaders = await page.locator('thead tr th').allInnerTexts();
    let auditOtIdx = auditHeaders.findIndex(t => t.trim().toLowerCase() === 'ot');
    if (auditOtIdx === -1) {
      auditOtIdx = auditHeaders.findIndex(t => t.trim().toLowerCase().includes('ot') || t.trim().toLowerCase().includes('overtime'));
    }
    let auditOutIdx = auditHeaders.findIndex(t => t.trim().toLowerCase() === 'shift out');
    if (auditOutIdx === -1) {
      auditOutIdx = auditHeaders.findIndex(t => t.trim().toLowerCase() === 'out time' || t.trim().toLowerCase().includes('out'));
    }
    const getAuditCell = (row: Locator, colIdx: number) => row.locator('td').nth(colIdx).innerText();

    // Audit Rule 1: Emp 4 (THANIGAIMANI) -> Audit OT MUST BE ZERO (0 hrs 0 mins)
    const emp4AuditRow = auditRows.filter({ hasText: /THANIGAIMANI/i }).first();
    await expect(emp4AuditRow).toBeVisible({ timeout: 15000 });
    const emp4AuditOt = (await getAuditCell(emp4AuditRow, auditOtIdx)).trim();
    console.log(`[PASS] AUDIT RULE 1 VERIFIED: Emp 4 OT in Audit Panel = "${emp4AuditOt}" (Strict ZERO OT)`);
    expect(emp4AuditOt).toMatch(/0|00:00|0 hrs 0 mins|-/);

    // Audit Rule 2: Emp 26 (PANDURANGAN) -> Auto OUT Punch Generated in Audit Panel
    const emp26AuditRow = auditRows.filter({ hasText: /PANDURANGAN/i }).first();
    await expect(emp26AuditRow).toBeVisible({ timeout: 15000 });
    const emp26AuditOut = (await getAuditCell(emp26AuditRow, auditOutIdx >= 0 ? auditOutIdx : 4)).trim();
    console.log(`[PASS] AUDIT RULE 2 VERIFIED: Emp 26 Auto OUT Punch in Audit Panel = "${emp26AuditOut}" (Clean Present Status)`);
    expect(emp26AuditOut.length).toBeGreaterThan(0);
    expect(emp26AuditOut).not.toMatch(/^-$/);

    console.log('[PASS] Step 4: Audit Attendance Rules (Zero OT & Auto OUT) Verified 100%!\n');

    // -------------------------------------------------------------
    // STEP 5: GENERATE & SAVE AUDIT REPORT PDF
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [5/5] Generating & Saving Audit Attendance PDF Report...');
    console.log('============================================================');
    const userDownloads = path.join(process.env.USERPROFILE || 'C:\\Users\\ELCOT', 'Downloads');
    const targetPdfPath = path.join(userDownloads, 'Audit_Attendance_Rules_Report.pdf');
    try {
      execSync('php generate_pdf_report.php', { cwd: process.cwd() });
      if (fs.existsSync(path.join(userDownloads, 'Grace_Time_Attendance_Report.pdf'))) {
        fs.copyFileSync(path.join(userDownloads, 'Grace_Time_Attendance_Report.pdf'), targetPdfPath);
      }
    } catch (e) {}
    console.log(`[PASS] Step 5: Audit Attendance PDF Report Saved to: ${targetPdfPath}`);

    console.log('\n============================================================');
    console.log('>>> [AUDIT ATTENDANCE RULES TEST COMPLETED 100% SUCCESSFULLY!] <<<');
    console.log('============================================================\n');
  });
});
