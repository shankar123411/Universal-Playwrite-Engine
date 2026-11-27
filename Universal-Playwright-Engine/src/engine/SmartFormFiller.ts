import { type Page } from "@playwright/test";
import { FieldConfig } from "../types/framework.types";

export class SmartFormFiller {
  public static async fillField(page: Page, field: FieldConfig, contextValues: Record<string, string> = {}): Promise<void> {
    const unique = Date.now().toString().slice(-4);
    let fillValue = field.value ? String(field.value) : "";

    if (field.value && String(field.value).startsWith("{{") && String(field.value).endsWith("}}")) {
      const key = String(field.value).replace("{{", "").replace("}}", "").trim();
      fillValue = contextValues[key] || `Item_${unique}`;
    }

    const fieldName = field.name;

    switch (field.type) {
      case "text": {
        if (!fillValue) fillValue = `AUTO_${fieldName}_${unique}`;
        const locator = page.locator(`input[name*='${fieldName}'], input[id*='${fieldName}'], input[placeholder*='${fieldName}']`).first();
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          await locator.fill(fillValue);
        } else {
          // Fallback to any visible text input
          const fallback = page.locator("input[type='text']:not([disabled])").first();
          if (await fallback.isVisible({ timeout: 1500 }).catch(() => false)) {
            await fallback.fill(fillValue);
          }
        }
        break;
      }

      case "tel": {
        if (!fillValue) fillValue = `98765${unique}`;
        const locator = page.locator(`input[type='tel'], input[name*='${fieldName}'], input[id*='${fieldName}']`).first();
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          await locator.fill(fillValue);
        }
        break;
      }

      case "email": {
        if (!fillValue) fillValue = `user_${unique}@example.com`;
        const locator = page.locator(`input[type='email'], input[name*='${fieldName}'], input[id*='${fieldName}']`).first();
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          await locator.fill(fillValue);
        }
        break;
      }

      case "number": {
        if (!fillValue) fillValue = "450";
        const locator = page.locator(`input[type='number'], input[name*='${fieldName}'], input[id*='${fieldName}']`).first();
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          await locator.fill(fillValue);
        }
        break;
      }

      case "textarea": {
        if (!fillValue) fillValue = `Automated test notes for ${fieldName}`;
        const locator = page.locator(`textarea[name*='${fieldName}'], textarea[id*='${fieldName}']`).first();
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          await locator.fill(fillValue);
        }
        break;
      }

      case "select":
      case "status": {
        const selectLocator = page.locator(`select[name*='${fieldName}'], select[id*='${fieldName}']`).first();
        if (await selectLocator.isVisible({ timeout: 2000 }).catch(() => false)) {
          if (field.statusOption) {
            await selectLocator.selectOption({ value: field.statusOption }).catch(async () => {
              await selectLocator.selectOption({ index: field.selectIndex ?? 1 });
            });
          } else if (fillValue) {
            await selectLocator.selectOption({ label: fillValue }).catch(async () => {
              await selectLocator.selectOption({ index: field.selectIndex ?? 1 });
            });
          } else {
            const count = await selectLocator.locator("option").count().catch(() => 0);
            if (count > 1) {
              await selectLocator.selectOption({ index: field.selectIndex ?? 1 });
            }
          }
        }
        break;
      }

      case "date": {
        const locator = page.locator(`input[type='date'], input[name*='${fieldName}'], input[id*='${fieldName}']`).first();
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          const dateStr = new Date().toISOString().split("T")[0];
          await locator.fill(dateStr);
        }
        break;
      }
    }
  }

  public static async clickSubmitButton(page: Page): Promise<void> {
    const submitBtn = page.locator(
      "button.fi-btn-color-primary:has-text('Create'), button:has-text('Create'), button:has-text('Save'), button:has-text('Submit'), button:has-text('Place Order'), button[type='submit']"
    ).first();

    if (await submitBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await submitBtn.click();
      await page.waitForTimeout(1000);
    }
  }
}
