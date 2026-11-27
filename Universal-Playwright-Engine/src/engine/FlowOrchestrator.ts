import { type Page } from "@playwright/test";
import { FlowConfig, EngineResult } from "../types/framework.types";
import { SmartFormFiller } from "./SmartFormFiller";
import { BugDetector } from "./BugDetector";

export class FlowOrchestrator {
  public static async runFlow(page: Page, config: FlowConfig): Promise<EngineResult[]> {
    const results: EngineResult[] = [];
    const contextValues: Record<string, string> = {};

    for (const step of config.steps) {
      const stepName = `Step ${step.stepNumber}. ${step.stepName}`;

      await page.goto(step.url, { waitUntil: "domcontentloaded" }).catch(() => {});
      await page.waitForTimeout(800);

      if (step.action === "create" && step.fields) {
        // Open Create form if New button is present
        const newBtn = page.locator("a[href*='/create'], button:has-text('New'), a:has-text('New')").first();
        if (await newBtn.isVisible().catch(() => false)) {
          await newBtn.click();
          await page.waitForTimeout(800);
        }

        // Fill form fields
        for (const field of step.fields) {
          await SmartFormFiller.fillField(page, field, contextValues);
        }

        // Extract context value if specified (e.g. primary text field)
        if (step.extractValueKey) {
          const firstTextField = step.fields.find((f) => f.type === "text");
          if (firstTextField) {
            const input = page.locator(`input[name*='${firstTextField.name}'], input[id*='${firstTextField.name}']`).first();
            const val = await input.inputValue().catch(() => "");
            if (val) {
              contextValues[step.extractValueKey] = val;
            }
          }
        }

        // Submit form
        const submitBtn = page.locator(
          "button.fi-btn-color-primary:has-text('Create'), button:has-text('Create'), button[type='submit']:has-text('Create')"
        ).first();
        await submitBtn.click().catch(() => {});

        // Check for Bugs / Server 500
        const bugResult = await BugDetector.checkForErrors(page, stepName);
        if (bugResult) {
          results.push(bugResult);
          break; // Stop flow execution on bug
        }
      }

      // Handle Table Search / Row Verification
      if (step.action === "verify" || step.expectedRowText) {
        const verifyText = step.expectedRowText || (step.useContextValueKey ? contextValues[step.useContextValueKey] : "");
        if (verifyText) {
          const searchInput = page.locator(".fi-ta-search-field input, input[type='search']").first();
          if (await searchInput.isVisible().catch(() => false)) {
            await searchInput.fill(verifyText);
            await searchInput.press("Enter");
            await page.waitForTimeout(1000);
          }

          const row = page.locator("tbody tr").filter({ hasText: verifyText }).first();
          const isVisible = await row.isVisible({ timeout: 10000 }).catch(() => false);

          if (!isVisible) {
            results.push({
              success: false,
              stepName,
              message: `[BUG DETECTED] Row with text '${verifyText}' not found during verification`,
            });
            break;
          }
        }
      }

      results.push({
        success: true,
        stepName,
        message: `Step ${step.stepNumber} ('${step.stepName}') completed successfully!`,
      });
    }

    return results;
  }
}
