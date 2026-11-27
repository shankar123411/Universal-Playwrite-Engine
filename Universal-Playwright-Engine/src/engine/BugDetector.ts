import { type Page } from "@playwright/test";
import { EngineResult } from "../types/framework.types";

export class BugDetector {
  public static async checkForErrors(page: Page, stepName: string): Promise<EngineResult | null> {
    await page.waitForTimeout(500);

    // 1. Check for Filament / Laravel form validation errors
    const validationErrors = page.locator(
      ".fi-fo-field-error-message, .invalid-feedback, .text-danger, [role='alert']:has-text('required'), .fi-no-notification-danger"
    );

    const errorCount = await validationErrors.count().catch(() => 0);
    if (errorCount > 0) {
      let errorTexts: string[] = [];
      for (let i = 0; i < Math.min(errorCount, 5); i++) {
        const text = await validationErrors.nth(i).innerText().catch(() => "");
        if (text) errorTexts.push(text.trim());
      }
      const combinedError = errorTexts.join("; ") || "Form validation error detected";

      const screenshotPath = `test-results/bug_${Date.now()}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});

      return {
        success: false,
        stepName,
        message: `[REAL BUG DETECTED] Validation failed at step '${stepName}'`,
        errorDetails: combinedError,
        screenshotPath,
      };
    }

    // 2. Check for Server 500 / Exception pages
    const pageText = await page.locator("body").innerText().catch(() => "");
    if (
      pageText.includes("500 | Server Error") ||
      pageText.includes("Internal Server Error") ||
      pageText.includes("TypeError") ||
      pageText.includes("Exception trace")
    ) {
      const screenshotPath = `test-results/server_error_${Date.now()}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});

      return {
        success: false,
        stepName,
        message: `[CRITICAL BUG DETECTED] Server 500 Exception at step '${stepName}'`,
        errorDetails: pageText.slice(0, 300),
        screenshotPath,
      };
    }

    return null;
  }
}
