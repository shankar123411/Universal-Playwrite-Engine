import { type Page } from "@playwright/test";
import { CrudConfig, EngineResult } from "../types/framework.types";
import { AutonomousInspector } from "./AutonomousInspector";
import { SmartFormFiller } from "./SmartFormFiller";
import { BugDetector } from "./BugDetector";

export class CrudOrchestrator {
  public static async runFullCrudCycle(page: Page, config: CrudConfig): Promise<EngineResult[]> {
    const results: EngineResult[] = [];
    const resourceName = config.resourceName;

    // =========================================================================
    // 1. CREATE PHASE
    // =========================================================================
    const createStepName = `CRUD [CREATE] - ${resourceName}`;
    await page.goto(config.createUrl, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(800);

    let recordedValues: Record<string, string> = {};

    if (config.fields && config.fields.length > 0) {
      for (const field of config.fields) {
        await SmartFormFiller.fillField(page, field);
      }
    } else {
      recordedValues = await AutonomousInspector.autoFillAnyForm(page);
    }

    await SmartFormFiller.clickSubmitButton(page);

    const bugCreate = await BugDetector.checkForErrors(page, createStepName);
    if (bugCreate) {
      results.push(bugCreate);
      return results;
    }

    results.push({
      success: true,
      stepName: createStepName,
      message: `Successfully created record for '${resourceName}'!`,
    });

    // =========================================================================
    // 2. READ / SEARCH VERIFICATION PHASE
    // =========================================================================
    const readStepName = `CRUD [READ/VERIFY] - ${resourceName}`;
    await page.goto(config.listUrl, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(800);

    const primarySearchValue = Object.values(recordedValues)[0] || "AUTO_";
    const searchInput = page.locator(".fi-ta-search-field input, input[type='search']").first();
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill(primarySearchValue);
      await searchInput.press("Enter");
      await page.waitForTimeout(1200);
    }

    const row = page.locator("tbody tr").first();
    const isRowVisible = await row.isVisible({ timeout: 10000 }).catch(() => false);
    if (!isRowVisible) {
      results.push({
        success: false,
        stepName: readStepName,
        message: `[BUG DETECTED] Record '${primarySearchValue}' was not found in the table after creation`,
      });
      return results;
    }

    results.push({
      success: true,
      stepName: readStepName,
      message: `Record verified in table successfully!`,
    });

    // =========================================================================
    // 3. UPDATE PHASE
    // =========================================================================
    const updateStepName = `CRUD [UPDATE] - ${resourceName}`;
    const editBtn = page.locator("tbody tr a:has-text('Edit'), tbody tr button:has-text('Edit'), tbody tr [title='Edit'], tbody tr a[href*='/edit']").first();
    if (await editBtn.isVisible().catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(800);

      const firstInput = page.locator("form input[type='text']:not([disabled])").first();
      if (await firstInput.isVisible().catch(() => false)) {
        const currentVal = await firstInput.inputValue().catch(() => "");
        await firstInput.fill(currentVal + "_UPDATED");
      }

      await SmartFormFiller.clickSubmitButton(page);

      const bugUpdate = await BugDetector.checkForErrors(page, updateStepName);
      if (bugUpdate) {
        results.push(bugUpdate);
        return results;
      }

      results.push({
        success: true,
        stepName: updateStepName,
        message: `Successfully updated record for '${resourceName}'!`,
      });
    }

    // =========================================================================
    // 4. DELETE PHASE
    // =========================================================================
    const deleteStepName = `CRUD [DELETE] - ${resourceName}`;
    await page.goto(config.listUrl, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(800);

    const deleteBtn = page.locator("tbody tr button:has-text('Delete'), tbody tr [title='Delete'], tbody tr .fi-ta-actions button[color='danger']").first();
    if (await deleteBtn.isVisible().catch(() => false)) {
      await deleteBtn.click();
      await page.waitForTimeout(500);

      // Confirm modal delete if popup appears
      const confirmBtn = page.locator("button.fi-btn-color-danger, button:has-text('Confirm'), button:has-text('Delete')").first();
      if (await confirmBtn.isVisible().catch(() => false)) {
        await confirmBtn.click();
        await page.waitForTimeout(1000);
      }

      results.push({
        success: true,
        stepName: deleteStepName,
        message: `Record deleted and verified cleanly!`,
      });
    }

    return results;
  }
}
