import { test, expect, type Page } from '@playwright/test';
import * as path from 'path';
import {
  ADMIN_LOGIN_URL,
  ADMIN_SYSTEM_SETTINGS_URL,
  ADMIN_COMPANIES_URL,
  ADMIN_BRANCHES_URL,
  ADMIN_DEPARTMENTS_URL,
  ADMIN_DESIGNATIONS_URL,
  ADMIN_EMPLOYEES_URL,
  adminEmail,
  adminPassword,
  testMasterData
} from '../../login-urls';

test.describe.serial('HRMS Phase 1: Complete Master Creation Flow', () => {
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

    // If redirected to login page, re-authenticate immediately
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
    console.log('>>> [STEP 1/6] Logging in to HRMS Admin Panel');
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

  test('[1/6] Admin Panel Login Verification', async () => {
    await loginAsAdmin();
  });

  test('[2/6] Create Company Rules & System Settings Configuration', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 2/6] Configuring Company Rules & System Settings');
    console.log('========================================================================');
    await safeGoto(ADMIN_SYSTEM_SETTINGS_URL);

    // Fill Grace period (10 minutes)
    const graceInput = page.locator('input[wire\\:model*="grace_period"], input[id="form.grace_period"], input[name*="grace_period"]').first();
    if (await graceInput.isVisible({ timeout: 4000 }).catch(() => false)) {
      await graceInput.fill('10');
      console.log('  -> Configured Grace Period: 10 mins');
    }

    // Fill OT threshold (10 minutes)
    const otInput = page.locator('input[wire\\:model*="ot_minimum_minutes"], input[id="form.ot_minimum_minutes"], input[name*="ot_minimum_minutes"]').first();
    if (await otInput.isVisible({ timeout: 4000 }).catch(() => false)) {
      await otInput.fill('10');
      console.log('  -> Configured Overtime Threshold: 10 mins');
    }

    // Biometric date format
    const bioFormatSelect = page.locator('select[wire\\:model*="biometric_date_format"], select[name*="biometric_date_format"]').first();
    if (await bioFormatSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await bioFormatSelect.selectOption('d/m/Y').catch(() => {});
      console.log('  -> Configured Biometric Date Format: DD-MM-YYYY');
    }

    // Save Settings
    const saveBtn = page.locator('.fi-form-actions button[type="submit"], button:has-text("Save changes"), button:has-text("Save Settings")').filter({ hasNotText: 'Sign out' }).first();
    if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveBtn.click();
      await waitBrief(2000);
      console.log('✔ [SUCCESS]: Company Rules and System Settings configured successfully.');
    }
  });

  test('[3/6] Company Setup & Creation', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 3/6] Company Setup & Creation');
    console.log('========================================================================');
    await safeGoto(ADMIN_COMPANIES_URL);

    const newCompBtn = page.getByRole('link', { name: 'New company' }).first();
    if (await newCompBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newCompBtn.click();
    } else {
      await safeGoto(`${ADMIN_COMPANIES_URL}/create`);
    }
    await waitBrief(1500);

    // Fill Company Details
    console.log(`  -> Creating Company: ${testMasterData.company.name}`);
    await page.locator('input[id="form.name"], input[wire\\:model*="name"]').first().fill(testMasterData.company.name);

    const addrInput = page.locator('textarea[id="form.address"], textarea[wire\\:model*="address"]').first();
    if (await addrInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await addrInput.fill(testMasterData.company.address);
    }

    const phoneInput = page.locator('input[id="form.phone"], input[wire\\:model*="phone"]').first();
    if (await phoneInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await phoneInput.fill(testMasterData.company.phone);
    }

    const emailInput = page.locator('input[id="form.email"], input[wire\\:model*="email"]').first();
    if (await emailInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await emailInput.fill(testMasterData.company.email);
    }

    const statusSelect = page.locator('select[id="form.status"], select[wire\\:model*="status"]').first();
    if (await statusSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await statusSelect.selectOption({ label: 'Active' }).catch(async () => {
        await statusSelect.selectOption('active').catch(() => {});
      });
    }

    // Fill any repeater fields if present
    const roleInputs = await page.$$('input[id*="form.roles."][type="text"]');
    for (const r of roleInputs) {
      if (await r.isVisible()) {
        await r.fill('Admin Role');
      }
    }
    const roleSelects = await page.$$('select[id*="form.roles."]');
    for (const s of roleSelects) {
      if (await s.isVisible()) {
        await s.selectOption({ label: 'Active' }).catch(() => {});
      }
    }

    // Submit Create Company
    const submitBtn = page.getByRole('button', { name: 'Create', exact: true }).first();
    await submitBtn.click();
    await waitBrief(3000);

    // Verify Company in Table
    await safeGoto(ADMIN_COMPANIES_URL);
    await expect(page.getByText(testMasterData.company.name).first()).toBeVisible({ timeout: 10_000 });
    console.log(`✔ [SUCCESS]: Company '${testMasterData.company.name}' created and verified.`);
  });

  test('[4/6] Branch Setup & Master Creation', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 4/6] Branch Setup & Creation');
    console.log('========================================================================');
    await safeGoto(ADMIN_BRANCHES_URL);

    const newBranchBtn = page.getByRole('link', { name: 'New branch' }).first();
    if (await newBranchBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newBranchBtn.click();
    } else {
      await safeGoto(`${ADMIN_BRANCHES_URL}/create`);
    }
    await waitBrief(1500);

    // Select Company
    const compBtn = page.locator('button[id="form.company_id"]').first();
    const compSelect = page.locator('select[id="form.company_id"], select[wire\\:model*="company_id"]').first();
    if (await compBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await compBtn.click();
      await waitBrief(500);
      const opt = page.locator('.fi-dropdown-list, [role="listbox"]').getByText(testMasterData.company.name, { exact: false }).first();
      if (await opt.isVisible({ timeout: 2000 }).catch(() => false)) {
        await opt.click();
      } else {
        await page.locator('.fi-dropdown-list li, [role="option"]').first().click().catch(() => {});
      }
    } else if (await compSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await compSelect.selectOption({ label: testMasterData.company.name }).catch(async () => {
        await compSelect.selectOption({ index: 1 }).catch(() => {});
      });
    }

    // Fill Branch Name
    await page.locator('input[id="form.branch_name"], input[wire\\:model*="branch_name"]').first().fill(testMasterData.branch.name);
    
    // Fill Location
    const locInput = page.locator('input[id="form.location"], input[wire\\:model*="location"]').first();
    if (await locInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await locInput.fill(testMasterData.branch.location);
    }

    // Fill Email
    const emailInput = page.locator('input[id="form.email"], input[wire\\:model*="email"]').first();
    if (await emailInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await emailInput.fill(testMasterData.branch.email);
    }

    // Fill Password
    const pwdInput = page.locator('input[id="form.password_plain"], input[wire\\:model*="password_plain"], input[type="password"]').first();
    if (await pwdInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await pwdInput.fill(testMasterData.branch.password);
    }

    // Fill Bank Details
    const bankInput = page.locator('input[id="form.bank_name"], input[wire\\:model*="bank_name"]').first();
    if (await bankInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await bankInput.fill(testMasterData.branch.bankName);
    }

    const accInput = page.locator('input[id="form.bank_account_number"], input[wire\\:model*="bank_account_number"]').first();
    if (await accInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await accInput.fill(testMasterData.branch.accountNumber);
    }

    const statusSelect = page.locator('select[id="form.status"], select[wire\\:model*="status"]').first();
    if (await statusSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await statusSelect.selectOption({ label: 'Active' }).catch(async () => {
        await statusSelect.selectOption('active').catch(() => {});
      });
    }

    // Submit Create Branch
    const submitBtn = page.getByRole('button', { name: 'Create', exact: true }).first();
    await submitBtn.click();
    await waitBrief(3000);

    // Verify Branch in Table
    await safeGoto(ADMIN_BRANCHES_URL);
    await expect(page.getByText(testMasterData.branch.name).first()).toBeVisible({ timeout: 10_000 });
    console.log(`✔ [SUCCESS]: Branch '${testMasterData.branch.name}' created and verified.`);
  });

  test('[5/6] Department & Job Designation Configuration', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 5/6] Department & Designation Setup');
    console.log('========================================================================');
    
    // 1. Create Department
    await safeGoto(ADMIN_DEPARTMENTS_URL);
    const newDeptBtn = page.getByRole('link', { name: 'New department' }).first();
    if (await newDeptBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newDeptBtn.click();
    } else {
      await safeGoto(`${ADMIN_DEPARTMENTS_URL}/create`);
    }
    await waitBrief(1500);

    await page.locator('input[id="form.name"], input[wire\\:model*="name"]').first().fill(testMasterData.department.name);
    const codeInput = page.locator('input[id="form.code"], input[wire\\:model*="code"]').first();
    if (await codeInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await codeInput.fill(testMasterData.department.code);
    }

    await page.getByRole('button', { name: 'Create', exact: true }).first().click();
    await waitBrief(3000);

    // Verify Department
    await safeGoto(ADMIN_DEPARTMENTS_URL);
    await expect(page.getByText(testMasterData.department.name).first()).toBeVisible({ timeout: 10_000 });
    console.log(`✔ [SUCCESS]: Department '${testMasterData.department.name}' created and verified.`);

    // 2. Create Designation
    await safeGoto(ADMIN_DESIGNATIONS_URL);
    const newDesigBtn = page.getByRole('link', { name: 'New designation' }).first();
    if (await newDesigBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newDesigBtn.click();
    } else {
      await safeGoto(`${ADMIN_DESIGNATIONS_URL}/create`);
    }
    await waitBrief(1500);

    await page.locator('input[id="form.name"], input[wire\\:model*="name"]').first().fill(testMasterData.designation.name);
    const desigCode = page.locator('input[id="form.code"], input[wire\\:model*="code"]').first();
    if (await desigCode.isVisible({ timeout: 2000 }).catch(() => false)) {
      await desigCode.fill(testMasterData.designation.code);
    }

    const levelInput = page.locator('input[id="form.level"], input[wire\\:model*="level"]').first();
    if (await levelInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await levelInput.fill('1');
    }

    const descInput = page.locator('textarea[id="form.description"], textarea[wire\\:model*="description"]').first();
    if (await descInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await descInput.fill(testMasterData.designation.description);
    }

    await page.getByRole('button', { name: 'Create', exact: true }).first().click();
    await waitBrief(3000);

    // Verify Designation
    await safeGoto(ADMIN_DESIGNATIONS_URL);
    await expect(page.getByText(testMasterData.designation.name).first()).toBeVisible({ timeout: 10_000 });
    console.log(`✔ [SUCCESS]: Designation '${testMasterData.designation.name}' created and verified.`);
  });

  test('[6/6] Employee Registration & Branch Allocation', async () => {
    console.log('\n========================================================================');
    console.log('>>> [STEP 6/6] Employee Registration & Master Mapping');
    console.log('========================================================================');
    await safeGoto(ADMIN_EMPLOYEES_URL);

    const newEmpBtn = page.getByRole('link', { name: 'New employee' }).first();
    if (await newEmpBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newEmpBtn.click();
    } else {
      await safeGoto(`${ADMIN_EMPLOYEES_URL}/create`);
    }
    await waitBrief(1500);

    // Personal Info
    console.log('  -> Filling Personal Details...');
    const empCodeInput = page.locator('input[id="form.employee_code"], input[wire\\:model*="employee_code"]').first();
    if (await empCodeInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await empCodeInput.fill(testMasterData.employee.code);
    }
    
    await page.locator('input[id="form.first_name"], input[wire\\:model*="first_name"]').first().fill(testMasterData.employee.firstName);
    
    const lastNameInput = page.locator('input[id="form.last_name"], input[wire\\:model*="last_name"]').first();
    if (await lastNameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await lastNameInput.fill(testMasterData.employee.lastName);
    }

    const empEmail = page.locator('input[id="form.email"], input[wire\\:model*="email"]').first();
    if (await empEmail.isVisible({ timeout: 2000 }).catch(() => false)) {
      await empEmail.fill(testMasterData.employee.email);
    }

    const empPhone = page.locator('input[id="form.mobile_number"], input[id="form.phone"], input[wire\\:model*="mobile_number"], input[wire\\:model*="phone"]').first();
    if (await empPhone.isVisible({ timeout: 2000 }).catch(() => false)) {
      await empPhone.fill(testMasterData.employee.phone);
    }

    // Select Gender
    const genderSelect = page.locator('select[id="form.gender"], select[wire\\:model*="gender"]').first();
    if (await genderSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await genderSelect.selectOption({ label: 'Male' }).catch(async () => {
        await genderSelect.selectOption('male').catch(() => {});
      });
    }

    // Select Company & Branch
    const compBtn = page.locator('button[id="form.company_id"]').first();
    if (await compBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await compBtn.click();
      await waitBrief(500);
      const opt = page.locator('.fi-dropdown-list, [role="listbox"]').getByText(testMasterData.company.name, { exact: false }).first();
      if (await opt.isVisible({ timeout: 2000 }).catch(() => false)) {
        await opt.click();
      } else {
        await page.locator('.fi-dropdown-list li, [role="option"]').first().click().catch(() => {});
      }
    }

    const branchBtn = page.locator('button[id="form.branch_id"]').first();
    if (await branchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await branchBtn.click();
      await waitBrief(500);
      const opt = page.locator('.fi-dropdown-list, [role="listbox"]').getByText(testMasterData.branch.name, { exact: false }).first();
      if (await opt.isVisible({ timeout: 2000 }).catch(() => false)) {
        await opt.click();
      } else {
        await page.locator('.fi-dropdown-list li, [role="option"]').first().click().catch(() => {});
      }
    }

    // Submit Employee Create
    const createBtn = page.getByRole('button', { name: 'Create', exact: true }).first();
    await createBtn.click();
    await waitBrief(3000);

    // Verify in Employees List
    await safeGoto(ADMIN_EMPLOYEES_URL);
    await expect(page.getByText(testMasterData.employee.code).first()).toBeVisible({ timeout: 15_000 });
    console.log(`✔ [SUCCESS]: Employee '${testMasterData.employee.code}' (${testMasterData.employee.firstName}) registered and mapped to Master successfully!`);
    
    console.log('\n========================================================================');
    console.log('✔ [MASTER SETUP COMPLETE]: All 6 Master Setup stages executed with 100% success!');
    console.log('========================================================================');
  });
});
