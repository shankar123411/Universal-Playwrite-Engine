import { type Page } from "@playwright/test";

export class AutonomousInspector {
  public static async autoFillAnyForm(page: Page, customData: Record<string, any> = {}): Promise<Record<string, string>> {
    const unique = Date.now().toString().slice(-4);
    const recordedValues: Record<string, string> = {};

    await page.waitForTimeout(600);

    // 1. Text / Email / Tel / Number inputs
    const inputs = page.locator("form input:not([type='hidden']):not([type='submit']):not([disabled])");
    const inputCount = await inputs.count().catch(() => 0);

    for (let i = 0; i < inputCount; i++) {
      const input = inputs.nth(i);
      const isVisible = await input.isVisible().catch(() => false);
      if (!isVisible) continue;

      const type = (await input.getAttribute("type").catch(() => "text")) || "text";
      const name = (await input.getAttribute("name").catch(() => "")) || "";
      const id = (await input.getAttribute("id").catch(() => "")) || "";
      const fieldKey = name || id || `field_${i}`;

      let val = customData[fieldKey] || customData[name] || customData[id] || "";

      if (!val) {
        if (type === "email" || fieldKey.toLowerCase().includes("email")) {
          val = `auto_${unique}@example.com`;
        } else if (type === "tel" || fieldKey.toLowerCase().includes("phone") || fieldKey.toLowerCase().includes("mobile")) {
          val = `98765${unique}`;
        } else if (type === "number" || fieldKey.toLowerCase().includes("amount") || fieldKey.toLowerCase().includes("price") || fieldKey.toLowerCase().includes("qty") || fieldKey.toLowerCase().includes("capacity")) {
          val = fieldKey.toLowerCase().includes("qty") ? "10" : "500";
        } else if (type === "date" || fieldKey.toLowerCase().includes("date")) {
          val = new Date().toISOString().split("T")[0];
        } else if (type === "password") {
          val = "password123";
        } else {
          val = `Item_${unique}`;
        }
      }

      await input.fill(String(val)).catch(() => {});
      recordedValues[fieldKey] = String(val);
      await page.waitForTimeout(150);
    }

    // 2. Textarea inputs
    const textareas = page.locator("form textarea:not([disabled])");
    const textareaCount = await textareas.count().catch(() => 0);
    for (let i = 0; i < textareaCount; i++) {
      const ta = textareas.nth(i);
      if (await ta.isVisible().catch(() => false)) {
        await ta.fill(`Automated human-like QA remarks ${unique}`).catch(() => {});
      }
    }

    // 3. Dropdowns & Selects (Native & Custom Choices/Alpine)
    const selects = page.locator("form select:not([disabled])");
    const selectCount = await selects.count().catch(() => 0);

    for (let i = 0; i < selectCount; i++) {
      const select = selects.nth(i);
      if (await select.isVisible().catch(() => false)) {
        const optionCount = await select.locator("option").count().catch(() => 0);
        if (optionCount > 1) {
          // Select 2nd option (index 1)
          await select.selectOption({ index: 1 }).catch(async () => {
            await select.selectOption({ index: optionCount - 1 });
          });
        }
      }
    }

    // 4. Custom Choices/Alpine click dropdowns if native selects are absent
    const customDropdowns = page.locator(".choices, [x-data*='select'], [role='combobox']");
    const customCount = await customDropdowns.count().catch(() => 0);
    for (let i = 0; i < customCount; i++) {
      const dd = customDropdowns.nth(i);
      if (await dd.isVisible().catch(() => false)) {
        await dd.click().catch(() => {});
        await page.waitForTimeout(200);
        const opt = page.locator(".choices__item--choice, [role='option']").first();
        if (await opt.isVisible().catch(() => false)) {
          await opt.click().catch(() => {});
        }
      }
    }

    return recordedValues;
  }
}
