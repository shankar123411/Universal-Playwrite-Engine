import { test, expect } from "@playwright/test";
import { CrudOrchestrator } from "../src/engine/CrudOrchestrator";
import { ReportGenerator } from "../src/engine/ReportGenerator";
import { CrudConfig } from "../src/types/framework.types";
import * as crudConfigData from "../config/sample_crud_config.json";

test.describe("Universal Playwright Engine — Automated CRUD Runner", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await page.goto("http://127.0.0.1:8000/admin/login");
    const emailInput = page.locator("input[type='email']").first();
    if (await emailInput.isVisible().catch(() => false)) {
      await emailInput.fill("admin@example.com");
      await page.locator("input[type='password']").first().fill("password");
      await page.locator("button[type='submit'], button:has-text('Sign in')").first().click();
      await page.waitForURL((url) => !url.href.includes("/login"), { timeout: 20000 }).catch(() => {});
    }
  });

  test("Run Generic CRUD Operation", async ({ page }) => {
    const config = crudConfigData as unknown as CrudConfig;
    const result = await CrudOrchestrator.runCrud(page, config);

    ReportGenerator.printSummary("Generic CRUD Suite", [result]);
    expect(result.success, result.message + (result.errorDetails ? ": " + result.errorDetails : "")).toBe(true);
  });
});
