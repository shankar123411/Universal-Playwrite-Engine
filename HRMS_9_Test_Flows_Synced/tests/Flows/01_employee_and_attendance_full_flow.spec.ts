import { BASE_URL, ADMIN_LOGIN_URL, BRANCH_LOGIN_URL, adminEmail, adminPassword, auditEmail, auditPassword, branchEmail, branchPassword, branchNorthEmail, branchNorthPassword } from '../../login-urls';
import { test, expect } from "@playwright/test";
import * as path from "path";

test.use({
  viewport: { width: 1440, height: 900 },
});

test.describe("HRMS Full Lifecycle Flow", () => {
  test.setTimeout(600000); // 10 minutes overall test timeout

  test("Run Exact Sequence: Login -> Delete Attendances -> Delete Employees -> Upload Attendance Excel -> Upload Biometric DAT -> Upload Employee Excel", async ({
    page,
  }) => {
    // Strictly monitor HTTP 500 responses - fail immediately if server errors occur!
    let lastServerError: string | null = null;
    page.on("response", (response) => {
      if (response.status() >= 500) {
        lastServerError = `HTTP ${response.status()} error on ${response.url()}`;
        console.error(`? [SERVER ERROR DETECTED]: ${lastServerError}`);
      }
    });

    const checkServerError = () => {
      if (lastServerError) {
        throw new Error(`Test Failed due to backend error: ${lastServerError}`);
      }
    };

    const liveGeFile = path.resolve("fixtures/live_ge.xlsx");
    const attendancesFile = path.resolve("fixtures/attendances.xlsx");
    const iocDatFile = path.resolve("fixtures/ioc.dat");

    const attendancesUrl = "http://127.0.0.1:8000/admin/attendances";
    const employeesUrl = "http://127.0.0.1:8000/admin/employees";

    // Helper: Safely upload file in Filament FilePond and submit form without race condition
    const uploadAndSubmitInModal = async (filePath: string, labelText: string) => {
      checkServerError();

      const modal = page.locator(".fi-modal-window:not([wire\\:key*='notifications'])").first();
      await modal.waitFor({ state: "visible", timeout: 15000 });

      const fileInput = modal.locator("input[type='file']").first();
      await fileInput.waitFor({ state: "attached", timeout: 15000 });
      console.log(`Selecting file: ${path.basename(filePath)}`);

      // Set file input
      await fileInput.setInputFiles(filePath);

      // Wait for FilePond to complete client upload
      console.log(`Waiting for ${path.basename(filePath)} upload to complete...`);
      await page.waitForTimeout(3000);

      const filepondIdle = modal.locator(".filepond--item[data-filepond-item-state='idle']").first();
      if (await filepondIdle.count() > 0) {
        await filepondIdle.waitFor({ state: "visible", timeout: 30000 }).catch(() => {});
      }

      // Find submit button in modal
      const submitBtn = modal.locator("button[type='submit'], button:has-text('Submit')").first();
      await expect(submitBtn).toBeVisible({ timeout: 10000 });

      // Wait until submit button is enabled
      await expect(submitBtn).toBeEnabled({ timeout: 30000 });

      console.log(`Submitting form for ${labelText}...`);
      await submitBtn.click();

      console.log(`Form submitted for ${labelText}. Waiting for backend import & modal to close...`);

      // Wait for modal to hide naturally when backend finishes processing
      await modal.waitFor({ state: "hidden", timeout: 180000 });

      // Assert NO red error notifications popped up!
      const dangerNotification = page.locator(".fi-notification:has(.text-danger-600), .fi-notification-danger").first();
      if (await dangerNotification.isVisible().catch(() => false)) {
        const errorMsg = await dangerNotification.innerText().catch(() => "Unknown notification error");
        throw new Error(`[FAIL] ${labelText} import failed with UI error: ${errorMsg}`);
      }

      checkServerError();
      console.log(`[DONE] ${labelText} imported 100% cleanly without errors!`);
      await page.waitForTimeout(2000);
    };

    // -------------------------------------------------------------
    // STEP 1: SINGLE ADMIN LOGIN
    // -------------------------------------------------------------
    console.log("\n============================================================");
    console.log(">>> [1/6] Performing Admin Login...");
    console.log("============================================================");
    await page.goto("http://127.0.0.1:8000/admin/login", { waitUntil: "domcontentloaded" });
    await page.locator("input[type='email']").first().fill("admin@admin.com");
    await page.locator("input[type='password']").first().fill("admin@123");
    await page.locator("button[type='submit']").first().click();
    await page.waitForURL("**/admin", { timeout: 20000 });
    checkServerError();
    console.log("[PASS] Step 1: Logged in successfully to HRMS Admin Dashboard");

    // -------------------------------------------------------------
    // STEP 2: BULK DELETE ATTENDANCES & REFRESH VERIFY
    // -------------------------------------------------------------
    console.log("\n============================================================");
    console.log(">>> [2/6] Attendances: Select All -> Delete Selected -> Refresh...");
    console.log("============================================================");
    await page.goto(attendancesUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    let attRows = await page.locator("tbody tr").count();
    let isAttEmpty = await page.locator("text=No records found").isVisible().catch(() => false);
    console.log(`Current Attendance visible rows: ${attRows}`);

    if (attRows > 0 && !isAttEmpty) {
      await page.locator("thead input[type='checkbox']").first().click();
      await page.waitForTimeout(1000);

      const selectAllBtn = page.locator("button:has-text('Select all')").first();
      if (await selectAllBtn.isVisible().catch(() => false)) {
        const text = await selectAllBtn.innerText().catch(() => "");
        console.log(`Clicking select all button: "${text}"`);
        await selectAllBtn.click();
        await page.waitForTimeout(1000);
      }

      const deleteSelBtn = page.locator("button:has-text('Delete selected')").first();
      await expect(deleteSelBtn).toBeVisible({ timeout: 5000 });
      await deleteSelBtn.click();
      await page.waitForTimeout(1000);

      const confirmModal = page.locator(".fi-modal-window:not([wire\\:key*='notifications'])").first();
      const confirmDeleteBtn = confirmModal.locator("button:has-text('Delete')").last();
      await expect(confirmDeleteBtn).toBeVisible({ timeout: 5000 });
      await confirmDeleteBtn.click();
      console.log("Confirmed Attendance Deletion modal");

      await confirmModal.waitFor({ state: "hidden", timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(2000);
    }

    console.log("Refreshing Attendances page to verify deletion...");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    checkServerError();

    const attCountAfterDelete = await page.locator("tbody tr").count();
    const attEmptyAfterDelete = await page.locator("text=No records found").isVisible().catch(() => false);
    console.log(`Attendances post-delete check - Rows: ${attCountAfterDelete}, Empty: ${attEmptyAfterDelete}`);
    expect(attCountAfterDelete).toBe(0);
    console.log("[PASS] Step 2: Attendances deleted & verified empty on refresh!");

    // -------------------------------------------------------------
    // STEP 3: BULK DELETE EMPLOYEES & REFRESH VERIFY
    // -------------------------------------------------------------
    console.log("\n============================================================");
    console.log(">>> [3/6] Employees: Select All -> Bulk Actions -> Delete Selected -> Refresh...");
    console.log("============================================================");
    await page.goto(employeesUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    let empRows = await page.locator("tbody tr").count();
    let isEmpEmpty = await page.locator("text=No records found").isVisible().catch(() => false);
    console.log(`Current Employee visible rows: ${empRows}`);

    if (empRows > 0 && !isEmpEmpty) {
      await page.locator("thead input[type='checkbox']").first().click();
      await page.waitForTimeout(1000);

      const selectAllBtn = page.locator("button:has-text('Select all')").first();
      if (await selectAllBtn.isVisible().catch(() => false)) {
        const text = await selectAllBtn.innerText().catch(() => "");
        console.log(`Clicking select all button: "${text}"`);
        await selectAllBtn.click();
        await page.waitForTimeout(1000);
      }

      const bulkBtn = page.locator("button:has-text('Bulk actions')").first();
      await expect(bulkBtn).toBeVisible({ timeout: 5000 });
      console.log("Clicking 'Bulk actions' dropdown button...");
      await bulkBtn.click();
      await page.waitForTimeout(500);

      const deleteMenuItem = page.locator("button:has-text('Delete selected'), [role='menuitem']:has-text('Delete selected')").first();
      await expect(deleteMenuItem).toBeVisible({ timeout: 5000 });
      await deleteMenuItem.click();
      await page.waitForTimeout(1000);

      const confirmModal = page.locator(".fi-modal-window:not([wire\\:key*='notifications'])").first();
      const confirmDeleteBtn = confirmModal.locator("button:has-text('Delete')").last();
      await expect(confirmDeleteBtn).toBeVisible({ timeout: 5000 });
      await confirmDeleteBtn.click();
      console.log("Confirmed Employee Deletion modal");

      await confirmModal.waitFor({ state: "hidden", timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(2000);
    }

    console.log("Refreshing Employees page to verify deletion...");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    checkServerError();

    const empCountAfterDelete = await page.locator("tbody tr").count();
    const empEmptyAfterDelete = await page.locator("text=No records found").isVisible().catch(() => false);
    console.log(`Employees post-delete check - Rows: ${empCountAfterDelete}, Empty: ${empEmptyAfterDelete}`);
    expect(empCountAfterDelete).toBe(0);
    console.log("[PASS] Step 3: Employees deleted & verified empty on refresh!");

    // -------------------------------------------------------------
    // STEP 4: UPLOAD ATTENDANCE EXCEL & REFRESH VERIFY
    // -------------------------------------------------------------
    console.log("\n============================================================");
    console.log(">>> [4/6] Attendances: Upload Excel (attendances.xlsx) -> Refresh...");
    console.log("============================================================");
    await page.goto(attendancesUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    const uploadAttBtn = page.locator("button:has-text('Upload Excel'), a:has-text('Upload Excel')").first();
    await expect(uploadAttBtn).toBeVisible({ timeout: 10000 });
    await uploadAttBtn.click();
    await page.waitForTimeout(1500);

    await uploadAndSubmitInModal(attendancesFile, "attendances.xlsx");

    console.log("Refreshing Attendances page to verify imported data...");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    checkServerError();

    const attCountAfterUpload = await page.locator("tbody tr").count();
    console.log(`Attendances visible count after Excel upload: ${attCountAfterUpload}`);
    expect(attCountAfterUpload).toBeGreaterThan(0);
    console.log("[PASS] Step 4: Attendances Excel uploaded and verified on refresh!");

    // -------------------------------------------------------------
    // STEP 5: IMPORT BIOMETRIC (.DAT) & REFRESH VERIFY
    // -------------------------------------------------------------
    console.log("\n============================================================");
    console.log(">>> [5/6] Attendances: Import Biometric (.dat - ioc.dat) -> Refresh...");
    console.log("============================================================");
    await page.goto(attendancesUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    const importBioBtn = page.locator("button:has-text('Import Biometric'), a:has-text('Import Biometric')").first();
    await expect(importBioBtn).toBeVisible({ timeout: 10000 });
    await importBioBtn.click();
    await page.waitForTimeout(1500);

    await uploadAndSubmitInModal(iocDatFile, "ioc.dat");

    console.log("Refreshing Attendances page to verify biometric import...");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    checkServerError();

    const attCountAfterBio = await page.locator("tbody tr").count();
    console.log(`Attendances visible count after Biometric import: ${attCountAfterBio}`);
    expect(attCountAfterBio).toBeGreaterThan(0);
    console.log("[PASS] Step 5: Biometric DAT imported and verified on refresh!");

    // -------------------------------------------------------------
    // STEP 6: UPLOAD EMPLOYEE EXCEL & REFRESH FINAL CHECK
    // -------------------------------------------------------------
    console.log("\n============================================================");
    console.log(">>> [6/6] Employees: Upload Excel (live_ge.xlsx) -> Refresh & Final Check...");
    console.log("============================================================");
    await page.goto(employeesUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    const uploadEmpBtn = page.locator("button:has-text('Upload Excel'), a:has-text('Upload Excel')").first();
    await expect(uploadEmpBtn).toBeVisible({ timeout: 10000 });
    await uploadEmpBtn.click();
    await page.waitForTimeout(1500);

    await uploadAndSubmitInModal(liveGeFile, "live_ge.xlsx");

    console.log("Refreshing Employees page for final verification...");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    checkServerError();

    const finalEmpCount = await page.locator("tbody tr").count();
    console.log(`Employees visible count after Excel upload: ${finalEmpCount}`);
    expect(finalEmpCount).toBeGreaterThan(0);
    console.log("[PASS] Step 6: Employee Register fully imported & verified on refresh!");

    console.log("\n==========================================================================");
    console.log("?? ALL 6 HRMS LIFECYCLE STEPS COMPLETED 100% SUCCESSFULLY WITH ZERO ERRORS! ??");
    console.log("==========================================================================");
  });
});
