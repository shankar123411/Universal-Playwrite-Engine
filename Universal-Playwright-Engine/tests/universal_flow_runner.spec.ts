import { test, expect } from "@playwright/test";
import { FlowOrchestrator } from "../src/engine/FlowOrchestrator";
import { ReportGenerator } from "../src/engine/ReportGenerator";
import { FlowConfig } from "../src/types/framework.types";
import * as flowConfigData from "../config/sample_p2p_flow.json";

test.describe("Universal Playwright Engine — Automated E2E Flow Runner", () => {
  test.setTimeout(240000);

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

  test("Run Generic Multi-Step E2E Business Flow", async ({ page }) => {
    const config = flowConfigData as unknown as FlowConfig;
    const results = await FlowOrchestrator.runFlow(page, config);

    ReportGenerator.printSummary(config.flowName, results);

    const failures = results.filter((r) => !r.success);
    expect(failures.length, `Flow had ${failures.length} failures`).toBe(0);
  });
});
