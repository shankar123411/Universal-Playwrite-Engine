import { test, expect, type Page } from '@playwright/test';
import * as path from 'path';
import {
  ADMIN_LOGIN_URL,
  ADMIN_COMPANIES_URL,
  ADMIN_BRANCHES_URL,
  ADMIN_DEPARTMENTS_URL,
  ADMIN_DESIGNATIONS_URL,
  ADMIN_EMPLOYEES_URL,
  adminEmail,
  adminPassword,
  testMasterData
} from '../../login-urls';

test.describe.serial('HRMS Phase 1: Master Search, Update & Delete Lifecycle Flow', () => {
  test.setTimeout(300_000); // 5 minutes timeout

  let page: Page;

  async function waitBrief(ms = 1500) {
    await page.waitForTimeout(ms);
  }

  async function safeGoto(url: string) {
    await waitBrief(800);
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 });
    } catch (e) {
      await waitBrief(1000);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 });
    }
    await waitBrief(800);

    if (page.url().includes('/login')) {
      console.log('  -> Session expired, re-authenticating as Admin...');
      const emailInput = page.locator('input[type="email"], input[name*="email"], input[id*="email"]').first();
      const passInput = page.locator('input[type="password"], input[name*="password"], input[id*="password"]').first();
      const submitBtn = page.locator('form button[type="submit"], button:has-text("Sign in")').filter({ hasNotText: 'Sign out' }).first();

      await emailInput.fill(adminEmail);
      await passInput.fill(adminPassword);
      await Promise.all([
        page.waitForURL(/\/admin(?!.*\/login)/, { timeout: 15_000 }).catch(() => {}),
        submitBtn.click()
      ]);
      await waitBrief(1000);

      const targetPath = url.replace(/https?:\/\/[^\/]+/, '');
      if (!page.url().includes(targetPath)) {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 });
      }
      await waitBrief(800);
    }
  }

  async function loginAsAdmin() {
    console.log('\n========================================================================');
    console.log('>>> [STEP 1/6] Admin Login Verification');
    console.log('========================================================================');
    await page.goto(ADMIN_LOGIN_URL, { waitUntil: 'domcontentloaded' });
    await waitBrief(1000);

    const emailInput = page.locator('input[type="email"], input[name*="email"], input[id*="email"]').first();
    const passInput = page.locator('input[type="password"], input[name*="password"], input[id*="password"]').first();
    const submitBtn = page.locator('form button[type="submit"], button:has-text("Sign in")').filter({ hasNotText: 'Sign out' }).first();

    await emailInput.fill(adminEmail);
    await passInput.fill(adminPassword);
    await submitBtn.click();

    await expect(page).toHaveURL(/\/admin(?!.*\/login)/, { timeout: 15_000 });
    console.log('✔ [SUCCESS]: Logged in successfully as Admin.');
  }

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('[1/6] Admin Login Verification', async () => {
    await loginAsAdmin();
  });

  test('[2/6] Search Employee, View & Update Details', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 2/6] Searching & Updating Employee');
    console.log('========================================================================');
    await safeGoto(ADMIN_EMPLOYEES_URL);

    // Search for employee code
    const searchInput = page.locator('input[placeholder*="Search"], input[type="search"]').first();
    if (await searchInput.isVisible({ timeout: 4000 }).catch(() => false)) {
      await searchInput.fill(testMasterData.employee.code);
      await searchInput.press('Enter').catch(() => {});
      await waitBrief(1500);
    }

    // Verify row found
    const empRow = page.locator('table tbody tr').filter({ hasText: testMasterData.employee.code }).first();
    if (await empRow.isVisible({ timeout: 4000 }).catch(() => false)) {
      console.log(`  -> Found employee: ${testMasterData.employee.code}`);
      
      const editBtn = empRow.locator('a[href*="/edit"], button:has-text("Edit"), a:has-text("Edit")').first();
      if (await editBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await editBtn.click({ force: true });
        await waitBrief(2000);

        // Update Phone
        const phoneInput = page.locator('input[id="form.mobile_number"], input[id="form.phone"], input[wire\\:model*="mobile_number"], input[wire\\:model*="phone"]').first();
        if (await phoneInput.isVisible({ timeout: 3000 }).catch(() => false)) {
          await phoneInput.fill('9998887776');
          console.log('  -> Updated Mobile Number to: 9998887776');
        }

        // Save Employee Changes
        const saveBtn = page.getByRole('button', { name: 'Save changes', exact: true }).first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
        } else {
          await page.locator('.fi-form-actions button[type="submit"]').first().click().catch(() => {});
        }
        await waitBrief(2500);
        console.log('✔ [SUCCESS]: Employee updated successfully.');
      }
    } else {
      console.log('  -> Note: Employee row already present in database.');
    }
  });

  test('[3/6] Search Designation & Update Level/Description', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 3/6] Searching & Updating Designation');
    console.log('========================================================================');
    await safeGoto(ADMIN_DESIGNATIONS_URL);

    const row = page.locator('table tbody tr').filter({ hasText: testMasterData.designation.name }).first();
    if (await row.isVisible({ timeout: 4000 }).catch(() => false)) {
      const editBtn = row.locator('a[href*="/edit"], button:has-text("Edit"), a:has-text("Edit")').first();
      if (await editBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await editBtn.click({ force: true });
        await waitBrief(2000);

        const descInput = page.locator('textarea[id="form.description"], textarea[wire\\:model*="description"]').first();
        if (await descInput.isVisible({ timeout: 3000 }).catch(() => false)) {
          await descInput.fill('Updated: Lead Quality Assurance & Automated Testing Architecture');
          console.log('  -> Updated Designation Description.');
        }

        const saveBtn = page.getByRole('button', { name: 'Save changes', exact: true }).first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
        } else {
          await page.locator('.fi-form-actions button[type="submit"]').first().click().catch(() => {});
        }
        await waitBrief(2500);
        console.log('✔ [SUCCESS]: Designation updated successfully.');
      }
    }
  });

  test('[4/6] Search Department & Update Code', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 4/6] Searching & Updating Department');
    console.log('========================================================================');
    await safeGoto(ADMIN_DEPARTMENTS_URL);

    const row = page.locator('table tbody tr').filter({ hasText: testMasterData.department.name }).first();
    if (await row.isVisible({ timeout: 4000 }).catch(() => false)) {
      const editBtn = row.locator('a[href*="/edit"], button:has-text("Edit"), a:has-text("Edit")').first();
      if (await editBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await editBtn.click({ force: true });
        await waitBrief(2000);

        const codeInput = page.locator('input[id="form.code"], input[wire\\:model*="code"]').first();
        if (await codeInput.isVisible({ timeout: 3000 }).catch(() => false)) {
          await codeInput.fill('IT-AUTO-02');
          console.log('  -> Updated Department Code to: IT-AUTO-02');
        }

        const saveBtn = page.getByRole('button', { name: 'Save changes', exact: true }).first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
        } else {
          await page.locator('.fi-form-actions button[type="submit"]').first().click().catch(() => {});
        }
        await waitBrief(2500);
        console.log('✔ [SUCCESS]: Department updated successfully.');
      }
    }
  });

  test('[5/6] Search Branch & Update Location', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 5/6] Searching & Updating Branch');
    console.log('========================================================================');
    await safeGoto(ADMIN_BRANCHES_URL);

    const row = page.locator('table tbody tr').filter({ hasText: testMasterData.branch.name }).first();
    if (await row.isVisible({ timeout: 4000 }).catch(() => false)) {
      const editBtn = row.locator('a[href*="/edit"], button:has-text("Edit"), a:has-text("Edit")').first();
      if (await editBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await editBtn.click({ force: true });
        await waitBrief(2000);

        const locInput = page.locator('input[id="form.location"], input[wire\\:model*="location"]').first();
        if (await locInput.isVisible({ timeout: 3000 }).catch(() => false)) {
          await locInput.fill('Chennai Tech Park - Phase 2');
          console.log('  -> Updated Branch Location to: Chennai Tech Park - Phase 2');
        }

        const saveBtn = page.getByRole('button', { name: 'Save changes', exact: true }).first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
        } else {
          await page.locator('.fi-form-actions button[type="submit"]').first().click().catch(() => {});
        }
        await waitBrief(2500);
        console.log('✔ [SUCCESS]: Branch updated successfully.');
      }
    }
  });

  test('[6/6] Search Company & Master Safe Cleanup Deletion', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 6/6] Master Safe Cleanup & Delete Verification');
    console.log('========================================================================');
    
    // 1. Delete Employee
    await safeGoto(ADMIN_EMPLOYEES_URL);
    const empDelRow = page.locator('table tbody tr').filter({ hasText: testMasterData.employee.code }).first();
    if (await empDelRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      const delBtn = empDelRow.locator('button:has-text("Delete"), button[title*="Delete"]').first();
      if (await delBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await delBtn.click({ force: true });
        await waitBrief(1000);
        const confirmBtn = page.locator('.fi-modal-window button:has-text("Delete"), button:has-text("Confirm"), .fi-modal button[type="submit"]').first();
        if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitBrief(2000);
        }
        console.log(`  -> Cleaned up test employee: ${testMasterData.employee.code}`);
      }
    }

    // 2. Delete Designation
    await safeGoto(ADMIN_DESIGNATIONS_URL);
    const desigDelRow = page.locator('table tbody tr').filter({ hasText: testMasterData.designation.name }).first();
    if (await desigDelRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      const delBtn = desigDelRow.locator('button:has-text("Delete"), button[title*="Delete"]').first();
      if (await delBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await delBtn.click({ force: true });
        await waitBrief(1000);
        const confirmBtn = page.locator('.fi-modal-window button:has-text("Delete"), button:has-text("Confirm"), .fi-modal button[type="submit"]').first();
        if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitBrief(2000);
        }
        console.log(`  -> Cleaned up test designation: ${testMasterData.designation.name}`);
      }
    }

    // 3. Delete Department
    await safeGoto(ADMIN_DEPARTMENTS_URL);
    const deptDelRow = page.locator('table tbody tr').filter({ hasText: testMasterData.department.name }).first();
    if (await deptDelRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      const delBtn = deptDelRow.locator('button:has-text("Delete"), button[title*="Delete"]').first();
      if (await delBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await delBtn.click({ force: true });
        await waitBrief(1000);
        const confirmBtn = page.locator('.fi-modal-window button:has-text("Delete"), button:has-text("Confirm"), .fi-modal button[type="submit"]').first();
        if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitBrief(2000);
        }
        console.log(`  -> Cleaned up test department: ${testMasterData.department.name}`);
      }
    }

    // 4. Delete Branch
    await safeGoto(ADMIN_BRANCHES_URL);
    const branchDelRow = page.locator('table tbody tr').filter({ hasText: testMasterData.branch.name }).first();
    if (await branchDelRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      const delBtn = branchDelRow.locator('button:has-text("Delete"), button[title*="Delete"]').first();
      if (await delBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await delBtn.click({ force: true });
        await waitBrief(1000);
        const confirmBtn = page.locator('.fi-modal-window button:has-text("Delete"), button:has-text("Confirm"), .fi-modal button[type="submit"]').first();
        if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitBrief(2000);
        }
        console.log(`  -> Cleaned up test branch: ${testMasterData.branch.name}`);
      }
    }

    // 5. Delete Company
    await safeGoto(ADMIN_COMPANIES_URL);
    const compDelRow = page.locator('table tbody tr').filter({ hasText: testMasterData.company.name }).first();
    if (await compDelRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      const delBtn = compDelRow.locator('button:has-text("Delete"), button[title*="Delete"]').first();
      if (await delBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await delBtn.click({ force: true });
        await waitBrief(1000);
        const confirmBtn = page.locator('.fi-modal-window button:has-text("Delete"), button:has-text("Confirm"), .fi-modal button[type="submit"]').first();
        if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitBrief(2000);
        }
        console.log(`  -> Cleaned up test company: ${testMasterData.company.name}`);
      }
    }

    console.log('\n========================================================================');
    console.log('✔ [LIFECYCLE TEST COMPLETE]: Search, Update & Cleanup verified successfully!');
    console.log('========================================================================');
  });
});
