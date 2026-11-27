import { BASE_URL, ADMIN_LOGIN_URL, BRANCH_LOGIN_URL, adminEmail, adminPassword, auditEmail, auditPassword, branchEmail, branchPassword, branchNorthEmail, branchNorthPassword } from '../../login-urls';
import { test, expect, type Locator, type Page } from '@playwright/test';
import path from 'path';

const loginUrl = 'http://127.0.0.1:8000/branch/login';
const settingsUrl = 'http://127.0.0.1:8000/branch/system-settings';
const attendanceUrl = 'http://127.0.0.1:8000/branch/attendances';
const datFile = path.resolve(path.resolve(__dirname, '../../fixtures/biometric_dd_mm_yyyy.dat'));

// Month names and Date parser (DD-Mon-YYYY or numeric)
const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const dateRe = /(\d{1,2})[-\/\s]([a-z]{3,})[-\/\s](\d{4})|(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})|(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/i;

function parseDate(text: string): Date | null {
  const m = text.match(dateRe);
  if (!m) return null;
  if (m[2]) {
    const month = monthNames.indexOf(m[2].slice(0, 3).toLowerCase());
    return month < 0 ? null : new Date(Number(m[3]), month, Number(m[1]));
  }
  return m[4]
    ? new Date(Number(m[4]), Number(m[5]) - 1, Number(m[6]))
    : new Date(Number(m[9]), Number(m[7]) - 1, Number(m[8]));
}

async function loginAsBranch(page: Page) {
  await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  
  const emailInput = page.locator('input[type="email"], input[name*="email"], input[id*="email"]').first();
  if (await emailInput.isVisible().catch(() => false)) {
    console.log('Logging into Branch panel as branch.south@masterhrms.example...');
    await emailInput.fill('branch.south@masterhrms.example');
    await page.locator('input[type="password"]').first().fill('DemoPass@123');
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL(/\/branch(?!.*\/login)/, { timeout: 15_000 });
  }
  console.log('[OK] Branch logged in successfully. Current URL:', page.url());
}

async function ensureAuthenticatedBranchPage(page: Page, targetUrl: string) {
  await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  if (page.url().includes('/login')) {
    console.log('Detected login redirect at ' + targetUrl + ', re-authenticating...');
    await loginAsBranch(page);
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
  }
}

async function clearAllFilters(page: Page) {
  const removeAll = page.getByRole('button', { name: /remove all filters/i }).first();
  if (await removeAll.isVisible({ timeout: 4000 }).catch(() => false)) {
    await removeAll.click();
    await page.waitForTimeout(1500);
  }
  await page.waitForLoadState('networkidle').catch(() => { });
}

async function deleteAllAttendances(page: Page) {
  console.log('>>> Checking and clearing existing attendance records...');
  await ensureAuthenticatedBranchPage(page, attendanceUrl);
  await clearAllFilters(page);

  const rowCount = await page.locator('table tbody tr').count();
  const isEmpty = await page.locator('text=No records found, text=No attendances').isVisible().catch(() => false);

  if (!isEmpty && rowCount > 0) {
    const selectAllCheckbox = page.locator('thead input[type="checkbox"]').first();
    if (await selectAllCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
      await selectAllCheckbox.check();
      await page.waitForTimeout(600);

      const selectAllLink = page.getByRole('button', { name: /^select all [\d,.\s]+$/i });
      if (await selectAllLink.isVisible({ timeout: 2000 }).catch(() => false)) {
        await selectAllLink.click();
        await page.waitForTimeout(600);
      }

      const deleteSelectedBtn = page.getByRole('button', { name: 'Delete selected' });
      if (await deleteSelectedBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await deleteSelectedBtn.click();
        await page.waitForTimeout(1000);

        const confirmButton = page.locator('button').filter({ hasText: /delete|confirm|yes|ok/i }).last();
        if (await confirmButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await confirmButton.click({ force: true });
          await page.waitForTimeout(3000);
        }
      }
    }
  }
  console.log('[OK] Attendance table is clean.');
}

test.describe.serial('BRANCH Panel - Biometric Date Format: DD-MM-YYYY (d/m/Y)', () => {
  test('Branch Login -> Set DD-MM-YYYY (d/m/Y) -> Upload .dat -> Verify jul and aug', async ({ page }) => {
    test.setTimeout(180_000);

    console.log('\n========================================================================');
    console.log('>>> [STEP 1/5] Logging in to HRMS Branch Panel');
    console.log('========================================================================');
    await loginAsBranch(page);

    console.log('\n========================================================================');
    console.log('>>> [STEP 2/5] Navigating to Branch System Settings & Selecting DD-MM-YYYY (d/m/Y)');
    console.log('========================================================================');
    await ensureAuthenticatedBranchPage(page, settingsUrl);

    // If location input is empty, fill it to ensure form validation passes
    const locationInput = page.locator('input[id*="location"], input[name*="location"]').first();
    if (await locationInput.isVisible().catch(() => false)) {
      const locVal = await locationInput.inputValue();
      if (!locVal || locVal.trim() === '') {
        await locationInput.fill('Chennai');
        await page.waitForTimeout(500);
      }
    }

    const dateSelect = page.locator('#form\\.biometric_date_format, select[id*="biometric_date_format"]').first();
    await expect(dateSelect).toBeVisible({ timeout: 20_000 });
    await dateSelect.selectOption('d/m/Y');
    await dateSelect.dispatchEvent('change');
    await page.waitForTimeout(1000);

    console.log('Saving System Settings...');
    const saveBtn = page.getByRole('button', { name: /save settings/i }).first();
    await saveBtn.scrollIntoViewIfNeeded();
    await saveBtn.click();
    await page.waitForTimeout(4000);

    // Verify persisted setting
    await ensureAuthenticatedBranchPage(page, settingsUrl);
    await expect(page.locator('#form\\.biometric_date_format, select[id*="biometric_date_format"]').first()).toHaveValue('d/m/Y', { timeout: 20_000 });
    console.log('[PASS] Biometric Date Format successfully set and saved as DD-MM-YYYY (d/m/Y) on Branch Panel!');

    console.log('\n========================================================================');
    console.log('>>> [STEP 3/5] Clearing Existing Attendance Data for Isolated Verification');
    console.log('========================================================================');
    await deleteAllAttendances(page);

    console.log('\n========================================================================');
    console.log('>>> [STEP 4/5] Uploading DD-MM-YYYY Biometric DAT file to Branch');
    console.log('========================================================================');
    await ensureAuthenticatedBranchPage(page, attendanceUrl);

    const importBtn = page.getByRole('button', { name: /Import Biometric\s*\(\.dat\)/i });
    await expect(importBtn).toBeVisible({ timeout: 30_000 });
    await importBtn.click();

    const modal = page.locator('[role="dialog"][wire\\:partial^="action-modals"]').filter({ hasText: /import biometric/i }).first();
    await expect(modal).toHaveClass(/fi-modal-open/, { timeout: 20_000 });

    const fileInput = modal.locator('input[type="file"]').first();
    await expect(fileInput).toBeAttached({ timeout: 30_000 });
    await fileInput.setInputFiles(datFile);

    // Wait for FilePond upload complete
    await expect(modal.locator('.filepond--file-status-main').filter({ hasText: /upload complete/i }).first()).toBeVisible({ timeout: 30_000 });
    console.log('File upload complete in modal, submitting import...');

    const submitBtn = modal.getByRole('button', { name: /^(submit|import|upload)$/i });
    await expect(async () => {
      await submitBtn.click({ timeout: 2000 });
    }).toPass({ timeout: 30000 });

    await page.waitForTimeout(4000);

    console.log('\n========================================================================');
    console.log('>>> [STEP 5/5] Verifying Imported Attendance Rows & Exact Date Parsing on Branch');
    console.log('========================================================================');
    await ensureAuthenticatedBranchPage(page, attendanceUrl + '?sort=date:asc');
    await clearAllFilters(page);

    const rows = page.locator('table tbody tr');
    await expect(rows.first()).toBeVisible({ timeout: 30_000 });

    const rowCount = await rows.count();
    console.log('Total attendance rows found: ' + rowCount);
    expect(rowCount).toBeGreaterThan(0);

    const headerTexts = await page.locator('thead tr th').allInnerTexts();
    const dateIndex = headerTexts.findIndex(t => t.trim().toLowerCase() === 'date');
    expect(dateIndex, 'Date column must exist in: ' + headerTexts.join(' | ')).toBeGreaterThanOrEqual(0);

    const dateCellText = (row: Locator) => row.locator('td').nth(dateIndex).innerText();
    const firstRow = rows.first();
    const lastRow = rows.nth(rowCount - 1);

    const firstDateStr = (await dateCellText(firstRow)).trim();
    const lastDateStr = (await dateCellText(lastRow)).trim();

    console.log('First row parsed Date : "' + firstDateStr + '"');
    console.log('Last row parsed Date  : "' + lastDateStr + '"');

    const firstDate = parseDate(firstDateStr);
    const lastDate = parseDate(lastDateStr);

    expect(firstDate, 'First date should be parsed correctly: "' + firstDateStr + '"').not.toBeNull();
    expect(lastDate, 'Last date should be parsed correctly: "' + lastDateStr + '"').not.toBeNull();

    // Verify first is July 2026 and last is August 2026
    expect(firstDateStr.toLowerCase()).toContain('jul');
    expect(lastDateStr.toLowerCase()).toContain('aug');

    // Chronological order verification
    expect(firstDate!.getTime()).toBeLessThanOrEqual(lastDate!.getTime());

    console.log('\n========================================================================');
    console.log('✅ SUCCESS: BRANCH DD-MM-YYYY BIOMETRIC TEST VERIFIED 100% CORRECTLY!');
    console.log('========================================================================\n');
  });
});
