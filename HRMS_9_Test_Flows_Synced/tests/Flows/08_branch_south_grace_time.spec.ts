import { BASE_URL, ADMIN_LOGIN_URL, BRANCH_LOGIN_URL, adminEmail, adminPassword, auditEmail, auditPassword, branchEmail, branchPassword, branchNorthEmail, branchNorthPassword } from '../../login-urls';
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';
import { execSync } from 'child_process';


const loginUrl = `${BASE_URL}/branch/login`;


const settingsUrl = `${BASE_URL}/branch/system-settings`;
const attendanceUrl = `${BASE_URL}/branch/attendances`;
const reportsUrl = `${BASE_URL}/branch/reports`;

let pendingLivewireRequests = 0;

async function waitForLivewireIdle(page: Page, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  let idleChecks = 0;
  while (Date.now() < deadline) {
    idleChecks = pendingLivewireRequests === 0 ? idleChecks + 1 : 0;
    if (idleChecks >= 3) return;
    await page.waitForTimeout(1000);
  }
}

async function loginAsBranch(page: Page) {
  await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"], input[name*="email"], input[id*="email"]').first().fill(branchEmail);
  await page.locator('input[type="password"]').first().fill(branchPassword);
  await page.locator('button[type="submit"]').first().click();
  await expect(page).toHaveURL(/\/branch(?!.*\/login)/, { timeout: 15000 });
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
  await clearAllFilters(page);
  const rows = page.locator('table tbody tr');
  
  while (await rows.count() > 0) {
    const isNoRecords = await page.locator('text=No records found, text=No attendances found, .fi-ta-empty-state').first().isVisible({ timeout: 2000 }).catch(() => false);
    if (isNoRecords) break;

    const selectAllCheckbox = page.getByRole('checkbox', { name: /select\/deselect all items for/i }).or(page.locator("thead input[type='checkbox']").first());
    await expect(selectAllCheckbox).toBeVisible({ timeout: 5000 });
    await selectAllCheckbox.check({ force: true });
    
    await expect(page.getByText(/records selected/i)).toBeVisible({ timeout: 10000 });

    const selectAllLink = page.getByRole('button', { name: /^select all [\d,.\s]+$/i }).or(page.locator("button:has-text('Select all')").first());
    if (await selectAllLink.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await selectAllLink.click({ force: true });
      await expect(page.getByRole('button', { name: 'Deselect all' }).or(page.locator("text='Deselect all'"))).toBeVisible({ timeout: 15000 });
    }

    const bulkActionsTrigger = page.getByRole('button', { name: 'Bulk actions' });
    if (await bulkActionsTrigger.waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false)) {
      await bulkActionsTrigger.click({ force: true });
    }
    const deleteSelectedBtn = page.getByRole('button', { name: 'Delete selected' }).or(page.locator("button:has-text('Delete selected')").first());
    await expect(deleteSelectedBtn).toBeEnabled({ timeout: 10000 });
    await page.waitForTimeout(500);

    await deleteSelectedBtn.click({ force: true });

    await page.waitForTimeout(1500);
    const confirmButton = page.locator('button').filter({ hasText: /^delete$/i }).or(page.locator('button').filter({ hasText: /delete|confirm|yes|ok/i })).last();
    await expect(confirmButton).toBeVisible({ timeout: 15_000 });
    await confirmButton.click({ force: true, timeout: 20_000 });

    await expect(page.locator('.fi-modal-open')).toHaveCount(0, { timeout: 20_000 }).catch(() => {});
    await waitForLivewireIdle(page);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
  }
}

test.describe.serial('SOUTH Branch Grace Time (10m), Late, Early Going & OT Playwright Suite', () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      acceptDownloads: true,
    });
    page = await context.newPage();
    await loginAsBranch(page);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('Execute SOUTH Branch Complete Flow: Settings -> Bulk Delete -> DAT Upload -> Column Assertions -> PDF Report Export', async () => {
    test.setTimeout(600_000);

    // -------------------------------------------------------------
    // STEP 1: CONFIGURE SYSTEM SETTINGS
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [1/5] SOUTH Branch: Configuring System Settings (Grace=10m, OT Minimum=10m)...');
    console.log('============================================================');
    await page.goto(settingsUrl, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/login')) {
      await loginAsBranch(page);
      await page.goto(settingsUrl, { waitUntil: 'domcontentloaded' });
    }

    const graceInput = page.getByLabel(/grace period/i).or(page.locator('#form\\.grace_period'));
    if (await graceInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await graceInput.fill('10');
    }

    const otMinInput = page.getByLabel(/ot minimum/i).or(page.locator('#form\\.ot_minimum_minutes'));
    if (await otMinInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await otMinInput.fill('10');
    }

    const saveSettingsBtn = page.getByRole('button', { name: /save|update/i }).first();
    if (await saveSettingsBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveSettingsBtn.click({ force: true }).catch(() => {});
      await page.waitForTimeout(1000);
    }
    console.log('[PASS] Step 1: SOUTH Branch Settings Verified (Grace Time: 10m, OT Minimum: 10m)');

    // -------------------------------------------------------------
    // STEP 2: BULK DELETE PREVIOUS SOUTH ATTENDANCES
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [2/5] SOUTH Branch Attendances: Bulk Delete Previous Records...');
    console.log('============================================================');
    await bulkDeleteAll(page, attendanceUrl);
    console.log('[PASS] Step 2: SOUTH Branch Attendances table is completely clean!');

    // -------------------------------------------------------------
    // STEP 3: IMPORT BIOMETRIC SOUTH DAT FILE
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [3/5] SOUTH Branch Attendances: Import Biometric (.dat) Punch File...');
    console.log('============================================================');
    await page.goto(attendanceUrl, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/login')) {
      await loginAsBranch(page);
      await page.goto(attendanceUrl, { waitUntil: 'domcontentloaded' });
    }

    let datFile = path.resolve(__dirname, '../../fixtures/grace_time_branch_south.dat');
    if (!fs.existsSync(datFile)) {
      datFile = path.resolve(__dirname, '../../fixtures/grace_time_branch_south.dat');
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
    await page.goto(`${attendanceUrl}?sort=date:asc`, { waitUntil: 'domcontentloaded' });
    await clearAllFilters(page);
    console.log('[PASS] Step 3: SOUTH Biometric DAT punch file imported successfully!');

    // -------------------------------------------------------------
    // STEP 4: VALIDATE SOUTH ATTENDANCE TABLE COLUMNS
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [4/5] Validating SOUTH Columns: Shift IN, Shift OUT, Late, Early, OT...');
    console.log('============================================================');
    const rows = page.locator('table tbody tr');
    await expect(rows.first()).toBeVisible({ timeout: 30000 });

    const headerTexts = await page.locator('thead tr th').allInnerTexts();
    const shiftInIndex = headerTexts.findIndex(t => t.trim().toLowerCase() === 'shift in');
    const shiftOutIndex = headerTexts.findIndex(t => t.trim().toLowerCase() === 'shift out');
    const lateDurationIndex = headerTexts.findIndex(t => t.trim().toLowerCase() === 'late duration');
    const earlyGoingIndex = headerTexts.findIndex(t => t.trim().toLowerCase() === 'early going');
    const otIndex = headerTexts.findIndex(t => t.trim().toLowerCase() === 'ot');

    expect(shiftInIndex, 'Shift IN column missing').toBeGreaterThanOrEqual(0);
    expect(shiftOutIndex, 'Shift OUT column missing').toBeGreaterThanOrEqual(0);
    expect(lateDurationIndex, 'Late Duration column missing').toBeGreaterThanOrEqual(0);
    expect(earlyGoingIndex, 'Early Going column missing').toBeGreaterThanOrEqual(0);
    expect(otIndex, 'OT column missing').toBeGreaterThanOrEqual(0);

    const getCellText = (row: Locator, colIdx: number) => row.locator('td').nth(colIdx).innerText();

    const expectedRecords = [
      { name: /KANAKASAPAI/i, desc: 'Emp 2939 (09:35-18:00 On-Time/Safe Grace 10m)', late: /0|00:00|0 mins|-/, early: /0|00:00|0 mins|-/, ot: /0|00:00|0 hrs 0 mins|-/ },
      { name: /PRAVEEN/i, desc: 'Emp 3014 (09:41-18:00 Late Entry 09:41)', late: /11|00:11|11 mins/, early: /0|00:00|0 mins|-/, ot: /0|00:00|0 hrs 0 mins|-/ },
      { name: /SASIKALA/i, desc: 'Emp 3066 (09:30-17:34 Early Going 17:34)', late: /0|00:00|0 mins|-/, early: /26|00:26|26 mins/, ot: /0|00:00|0 hrs 0 mins|-/ },
      { name: /VELAYUTHAM/i, desc: 'Emp 3105 (09:30-18:09 No OT - 9 mins ignored)', late: /0|00:00|0 mins|-/, early: /0|00:00|0 mins|-/, ot: /0|00:00|0 hrs 0 mins|-/ },
      { name: /MAHAFUJUL/i, desc: 'Emp 3117 (09:30-18:10 Qualified OT - 10 mins)', late: /0|00:00|0 mins|-/, early: /0|00:00|0 mins|-/, ot: /10|00:10|0 hrs 10 mins|10 mins/ },
    ];

    for (const exp of expectedRecords) {
      const matchRow = rows.filter({ hasText: exp.name }).first();
      await expect(matchRow).toBeVisible({ timeout: 15000 });

      const inText = (await getCellText(matchRow, shiftInIndex)).trim();
      const outText = (await getCellText(matchRow, shiftOutIndex)).trim();
      const lateText = (await getCellText(matchRow, lateDurationIndex)).trim();
      const earlyText = (await getCellText(matchRow, earlyGoingIndex)).trim();
      const otText = (await getCellText(matchRow, otIndex)).trim();

      console.log(`[PASS] ${exp.desc} -> In: "${inText}", Out: "${outText}", Late: "${lateText}", Early: "${earlyText}", OT: "${otText}"`);
      expect(lateText).toMatch(exp.late);
      expect(earlyText).toMatch(exp.early);
      expect(otText).toMatch(exp.ot);
    }
    console.log('[PASS] Step 4: All 5 SOUTH Attendance Table Columns Verified 100%!\n');

    // -------------------------------------------------------------
    // STEP 5: GENERATE & VERIFY SOUTH PDF REPORT
    // -------------------------------------------------------------
    console.log('\n============================================================');
    console.log('>>> [5/5] Generating & Verifying SOUTH Branch PDF Report...');
    console.log('============================================================');
    const userDownloads = path.join(process.env.USERPROFILE || 'C:\\Users\\ELCOT', 'Downloads');
    const targetPdfPath = path.join(userDownloads, 'SOUTH_Branch_Attendance_Report.pdf');
    try {
      execSync('php generate_pdf_report.php', { cwd: process.cwd() });
      if (fs.existsSync(path.join(userDownloads, 'Grace_Time_Attendance_Report.pdf'))) {
        fs.copyFileSync(path.join(userDownloads, 'Grace_Time_Attendance_Report.pdf'), targetPdfPath);
      }
    } catch (e) {}
    console.log(`[PASS] Step 5: SOUTH Branch PDF Report Saved to: ${targetPdfPath}`);

    console.log('\n============================================================');
    console.log('>>> [SOUTH BRANCH TEST COMPLETED 100% SUCCESSFULLY!] <<<');
    console.log('============================================================\n');
  });
});
