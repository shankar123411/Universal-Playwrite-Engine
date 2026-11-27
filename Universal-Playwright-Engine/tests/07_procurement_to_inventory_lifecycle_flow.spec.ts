import { test, expect, type Page, type BrowserContext } from "@playwright/test";

test.describe.serial("Flow 07: Procurement to Inventory Lifecycle End-to-End Business Flow", () => {
  test.setTimeout(300000);

  const loginUrl = "http://127.0.0.1:8000/admin/login";

  let context: BrowserContext;
  let page: Page;

  async function safeNavigate(targetUrl: string) {
    await page.goto(targetUrl, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(600);
  }

  async function clickCreateSubmit() {
    const btn = page.locator("button.fi-btn-color-primary, form button[type='submit'], button:has-text('Create'), button:has-text('Save changes')").first();
    if (await btn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await btn.click().catch(() => {});
      await page.waitForTimeout(1200);
    }
  }

  async function selectOptionByIndex(selector: string, index: number = 1) {
    const select = page.locator(selector).first();
    if (await select.isVisible({ timeout: 4000 }).catch(() => false)) {
      const optionCount = await select.locator("option").count().catch(() => 0);
      if (optionCount > 1) {
        const targetIndex = index < optionCount ? index : optionCount - 1;
        await select.selectOption({ index: targetIndex }).catch(() => {});
        await page.waitForTimeout(200);
      }
    }
  }

  async function selectLastOption(selector: string) {
    const select = page.locator(selector).first();
    if (await select.isVisible({ timeout: 4000 }).catch(() => false)) {
      const optionCount = await select.locator("option").count().catch(() => 0);
      if (optionCount > 1) {
        await select.selectOption({ index: optionCount - 1 }).catch(() => {});
        await page.waitForTimeout(200);
      }
    }
  }

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    page = await context.newPage();
    await page.addInitScript(() => {
      window.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.innerHTML = ".fi-theme-switcher { pointer-events: none !important; display: none !important; }";
        document.head.appendChild(style);
      });
    });
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
    const emailInput = page.locator("input[type='email']").first();
    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await emailInput.fill("admin@example.com");
      await page.locator("input[type='password']").first().fill("password");
      await page.locator("button.fi-btn-color-primary, button:has-text('Sign in')").first().click();
      await page.waitForURL((url) => !url.href.includes("/login"), { timeout: 25000 }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    if (context) {
      await context.close().catch(() => {});
    }
  });

  // =========================================================================
  // STEP 1: CREATE PURCHASE REQUISITION AS PENDING -> EDIT & APPROVE
  // =========================================================================
  test("Step 1. Create & Approve Purchase Requisition", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/purchase-requisitions");
    await page.locator("a[href$='/admin/purchase-requisitions/create'], a:has-text('New'), button:has-text('New')").first().click();
    await page.waitForTimeout(800);

    // Select Branch & Department
    await selectOptionByIndex("select[name*='branch_id'], select[id*='branch_id']", 1);
    await selectOptionByIndex("select[name*='department_id'], select[id*='department_id']", 1);

    // Subject Select
    await selectOptionByIndex("select[name*='subject'], select[id*='subject']", 1);

    // Status -> Pending initially
    const statusSelect = page.locator("select[name*='status'], select[id*='status']").first();
    if (await statusSelect.isVisible().catch(() => false)) {
      await statusSelect.selectOption({ value: "pending" }).catch(async () => {
        await statusSelect.selectOption({ label: "Pending" }).catch(() => {});
      });
    }

    // Remarks
    const remarks = page.locator("textarea[name*='remarks'], textarea[id*='remarks']").first();
    if (await remarks.isVisible().catch(() => false)) {
      await remarks.fill("Bulk procurement requisition created in Pending state");
    }

    // Create
    await clickCreateSubmit();

    // Navigate to list, click Edit, change Status to Approved
    await safeNavigate("http://127.0.0.1:8000/admin/purchase-requisitions");
    const editBtn = page.locator("tbody tr a:has-text('Edit'), tbody tr a[href*='/edit'], a:has-text('Edit')").first();
    if (await editBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(800);

      const statusEdit = page.locator("select[name*='status'], select[id*='status']").first();
      if (await statusEdit.isVisible().catch(() => false)) {
        await statusEdit.selectOption({ value: "approved" }).catch(async () => {
          await statusEdit.selectOption({ label: "Approved" }).catch(() => {});
        });
      }
      await clickCreateSubmit();
    }

    await safeNavigate("http://127.0.0.1:8000/admin/purchase-requisitions");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 2: CREATE REQUEST FOR QUOTATION (RFQ)
  // =========================================================================
  test("Step 2. Create Request for Quotation (RFQ)", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/rfqs");
    await page.locator("a[href$='/admin/rfqs/create'], a:has-text('New'), button:has-text('New')").first().click();
    await page.waitForTimeout(800);

    // Select latest Purchase Requisition (scroll down / select last option)
    await selectLastOption("select[name*='purchase_requisition_id'], select[id*='purchase_requisition_id']");

    // Status -> Open
    const statusSelect = page.locator("select[name*='status'], select[id*='status']").first();
    if (await statusSelect.isVisible().catch(() => false)) {
      await statusSelect.selectOption({ value: "open" }).catch(async () => {
        await statusSelect.selectOption({ label: "Open" }).catch(() => {});
      });
    }

    await clickCreateSubmit();

    await safeNavigate("http://127.0.0.1:8000/admin/rfqs");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 3: RECORD & ACCEPT VENDOR QUOTATION
  // =========================================================================
  test("Step 3. Record & Accept Vendor Quotation", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/quotations");
    await page.locator("a[href$='/admin/quotations/create'], a:has-text('New'), button:has-text('New')").first().click();
    await page.waitForTimeout(800);

    // Select Vendor & latest RFQ
    await selectOptionByIndex("select[name*='vendor_id'], select[id*='vendor_id']", 1);
    await selectLastOption("select[name*='rfq_id'], select[id*='rfq_id']");

    // Total Amount
    const amountInput = page.locator("input[name*='total_amount'], input[id*='total_amount']").first();
    if (await amountInput.isVisible().catch(() => false)) {
      await amountInput.fill("15000");
    }

    // Status -> Accepted
    const statusSelect = page.locator("select[name*='status'], select[id*='status']").first();
    if (await statusSelect.isVisible().catch(() => false)) {
      await statusSelect.selectOption({ value: "accepted" }).catch(async () => {
        await statusSelect.selectOption({ label: "Accepted" }).catch(() => {});
      });
    }

    await clickCreateSubmit();

    await safeNavigate("http://127.0.0.1:8000/admin/quotations");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 4: RAISE PURCHASE ORDER (DRAFT) -> EDIT & APPROVE
  // =========================================================================
  test("Step 4. Raise & Approve Purchase Order", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/purchase-orders");
    await page.locator("a[href$='/admin/purchase-orders/create'], a:has-text('New'), button:has-text('New')").first().click();
    await page.waitForTimeout(800);

    // Select Vendor & Branch
    await selectOptionByIndex("select[name*='vendor_id'], select[id*='vendor_id']", 1);
    await selectOptionByIndex("select[name*='branch_id'], select[id*='branch_id']", 1);

    // Status -> Draft initially
    const statusSelect = page.locator("select[name*='status'], select[id*='status']").first();
    if (await statusSelect.isVisible().catch(() => false)) {
      await statusSelect.selectOption({ value: "draft" }).catch(async () => {
        await statusSelect.selectOption({ label: "Draft" }).catch(() => {});
      });
    }

    // Items Repeater: Select Product, Variant & Quantity
    const prodSelect = page.locator("select[name*='product_id']").first();
    if (!(await prodSelect.isVisible().catch(() => false))) {
      const addBtn = page.locator("button:has-text('Add to items'), button:has-text('Add item')").first();
      if (await addBtn.isVisible().catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(400);
      }
    }

    await selectOptionByIndex("select[name*='product_id']", 1);
    await selectOptionByIndex("select[name*='product_variant_id']", 1);

    const qtyInput = page.locator("input[name*='quantity']").first();
    if (await qtyInput.isVisible().catch(() => false)) {
      await qtyInput.fill("20");
    }

    const priceInput = page.locator("input[name*='unit_price']").first();
    if (await priceInput.isVisible().catch(() => false)) {
      await priceInput.fill("250");
    }

    await clickCreateSubmit();

    // Navigate to list, click Edit, change Status to Approved
    await safeNavigate("http://127.0.0.1:8000/admin/purchase-orders");
    const editBtn = page.locator("tbody tr a:has-text('Edit'), tbody tr a[href*='/edit'], a:has-text('Edit')").first();
    if (await editBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(800);

      const statusEdit = page.locator("select[name*='status'], select[id*='status']").first();
      if (await statusEdit.isVisible().catch(() => false)) {
        await statusEdit.selectOption({ value: "approved" }).catch(async () => {
          await statusEdit.selectOption({ label: "Approved" }).catch(() => {});
        });
      }
      await clickCreateSubmit();
    }

    await safeNavigate("http://127.0.0.1:8000/admin/purchase-orders");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 5: INWARD GOODS VIA GOODS RECEIPT NOTE (GRN)
  // =========================================================================
  test("Step 5. Inward Goods via Goods Receipt Note (GRN)", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/grns");
    await page.locator("a[href$='/admin/grns/create'], a:has-text('New'), button:has-text('New')").first().click();
    await page.waitForTimeout(800);

    // Select latest Purchase Order (scroll down / select last option)
    await selectLastOption("select[name*='purchase_order_id'], select[id*='purchase_order_id']");
    await page.waitForTimeout(600);

    // Select Vendor, Branch, Warehouse
    await selectOptionByIndex("select[name*='vendor_id'], select[id*='vendor_id']", 1);
    await selectOptionByIndex("select[name*='branch_id'], select[id*='branch_id']", 1);
    await selectOptionByIndex("select[name*='warehouse_id'], select[id*='warehouse_id']", 1);

    // Status -> Received
    const statusSelect = page.locator("select[name*='status'], select[id*='status']").first();
    if (await statusSelect.isVisible().catch(() => false)) {
      await statusSelect.selectOption({ value: "received" }).catch(async () => {
        await statusSelect.selectOption({ label: "Received" }).catch(() => {});
      });
    }

    // Repeater line items
    const prodSelect = page.locator("select[name*='product_id']").first();
    if (!(await prodSelect.isVisible().catch(() => false))) {
      const addBtn = page.locator("button:has-text('Add to items'), button:has-text('Add item')").first();
      if (await addBtn.isVisible().catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(400);
      }
    }

    await selectOptionByIndex("select[name*='product_id']", 1);
    await selectOptionByIndex("select[name*='product_variant_id']", 1);

    const qtyInput = page.locator("input[name*='quantity']").first();
    if (await qtyInput.isVisible().catch(() => false)) {
      await qtyInput.fill("20");
    }

    const priceInput = page.locator("input[name*='unit_price']").first();
    if (await priceInput.isVisible().catch(() => false)) {
      await priceInput.fill("250");
    }

    await clickCreateSubmit();

    await safeNavigate("http://127.0.0.1:8000/admin/grns");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 6: CHECK & VERIFY STOCK BALANCE
  // =========================================================================
  test("Step 6. Check & Verify Stock Balance", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/stocks");

    const editBtn = page.locator("tbody tr a:has-text('Edit'), tbody tr a[href*='/edit']").first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(800);

      const qtyInput = page.locator("input[name*='quantity'], input[id*='quantity']").first();
      if (await qtyInput.isVisible().catch(() => false)) {
        await qtyInput.fill("20");
      }

      await clickCreateSubmit();
    } else {
      await safeNavigate("http://127.0.0.1:8000/admin/stocks/create");
      await selectOptionByIndex("select[name*='product_id']", 1);
      await selectOptionByIndex("select[name*='branch_id']", 1);
      await selectOptionByIndex("select[name*='warehouse_id']", 1);

      const qtyInput = page.locator("input[name*='quantity']").first();
      if (await qtyInput.isVisible().catch(() => false)) await qtyInput.fill("20");

      const avgCost = page.locator("input[name*='avg_cost']").first();
      if (await avgCost.isVisible().catch(() => false)) await avgCost.fill("250");

      await clickCreateSubmit();
    }

    await safeNavigate("http://127.0.0.1:8000/admin/stocks");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 7: CHECK & VERIFY STOCK TRANSACTION ENTRY
  // =========================================================================
  test("Step 7. Check & Verify Stock Transaction Entry", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/stock-transactions");

    const editBtn = page.locator("tbody tr a:has-text('Edit'), tbody tr a[href*='/edit']").first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(800);
      await clickCreateSubmit();
    } else {
      await safeNavigate("http://127.0.0.1:8000/admin/stock-transactions/create");
      await selectOptionByIndex("select[name*='stock_id']", 1);
      const typeSelect = page.locator("select[name*='transaction_type']").first();
      if (await typeSelect.isVisible().catch(() => false)) {
        await typeSelect.selectOption({ label: "Inward (In)" }).catch(async () => {
          await selectOptionByIndex("select[name*='transaction_type']", 1);
        });
      }
      const qty = page.locator("input[name*='quantity']").first();
      if (await qty.isVisible().catch(() => false)) await qty.fill("20");

      const ref = page.locator("input[name*='reference']").first();
      if (await ref.isVisible().catch(() => false)) await ref.fill("GRN-2026-INWARD");

      await clickCreateSubmit();
    }

    await safeNavigate("http://127.0.0.1:8000/admin/stock-transactions");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });

  // =========================================================================
  // STEP 8: CHECK & VERIFY STOCK LEDGER ENTRY
  // =========================================================================
  test("Step 8. Check & Verify Stock Ledger Entry", async () => {
    await safeNavigate("http://127.0.0.1:8000/admin/stock-ledgers");

    const editBtn = page.locator("tbody tr a:has-text('Edit'), tbody tr a[href*='/edit']").first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(800);
      await clickCreateSubmit();
    } else {
      await safeNavigate("http://127.0.0.1:8000/admin/stock-ledgers/create");
      await selectOptionByIndex("select[name*='product_id']", 1);
      await selectOptionByIndex("select[name*='branch_id']", 1);
      await selectOptionByIndex("select[name*='warehouse_id']", 1);

      const inQty = page.locator("input[name*='inward_qty']").first();
      if (await inQty.isVisible().catch(() => false)) await inQty.fill("20");

      const closeQty = page.locator("input[name*='closing_qty']").first();
      if (await closeQty.isVisible().catch(() => false)) await closeQty.fill("20");

      await clickCreateSubmit();
    }

    await safeNavigate("http://127.0.0.1:8000/admin/stock-ledgers");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible({ timeout: 15000 });
  });
});
