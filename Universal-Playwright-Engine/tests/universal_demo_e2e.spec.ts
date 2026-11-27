import http from "http";
import { test, expect, type Page } from "@playwright/test";
import { BugDetector } from "../src/engine/BugDetector";

/**
 * Self-Contained Multi-Module Enterprise QA Demo Suite
 * Exercises:
 *  1. Authentication & KPI Dashboard
 *  2. 5-Record Employee Master CRUD (Create 5, Search, Department Filter, Edit, Delete)
 *  3. Leave & Attendance Approval Workflow (Apply -> Pending -> Approve)
 *  4. Payroll Processing & Summary Report Verification
 *  5. BugDetector DOM & Server Error Assertions + Logout
 */
let server: http.Server;
let baseUrl: string;
const isVisual = process.env.LIVE_VISUAL === "1";

async function humanPause(page: Page, ms = 1100) {
  if (isVisual) {
    await page.waitForTimeout(ms);
  }
}

async function setBanner(page: Page, stepText: string) {
  await page.evaluate((msg) => {
    let el = document.getElementById("qaStepBanner");
    if (!el) {
      el = document.createElement("div");
      el.id = "qaStepBanner";
      el.style.cssText =
        "position:fixed;top:14px;right:14px;z-index:9999;background:#0f172a;color:#fde68a;border:2px solid #f59e0b;padding:10px 16px;border-radius:10px;font:600 13px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.25);";
      document.body.appendChild(el);
    }
    el.textContent = msg;
  }, stepText);
}

async function typeField(page: Page, selector: string, value: string) {
  const loc = page.locator(selector);
  await loc.click();
  if (isVisual) {
    await loc.fill("");
    await loc.pressSequentially(value, { delay: 55 });
  } else {
    await loc.fill(value);
  }
}

const demoPortalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Master Enterprise QA Demo Portal</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; background: #f1f5f9; margin: 0; padding: 24px; color: #0f172a; }
    .card { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 24px; box-shadow: 0 8px 28px rgba(15,23,42,0.08); }
    .hidden { display: none !important; }
    .topbar { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 18px; }
    .tabs { display: flex; gap: 8px; margin-bottom: 18px; flex-wrap: wrap; }
    .tab-btn { background: #e2e8f0; color: #1e293b; border: none; padding: 9px 16px; border-radius: 8px; cursor: pointer; font-weight: 700; }
    .tab-btn.active { background: #1d4ed8; color: #fff; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; }
    .kpi small { color: #64748b; font-weight: 600; display: block; }
    .kpi strong { font-size: 22px; color: #0f172a; }
    input, select, button { padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13.5px; }
    input:focus, select:focus { outline: 2px solid #2563eb; border-color: #2563eb; }
    button { background: #1d4ed8; color: #fff; border: none; cursor: pointer; font-weight: 600; }
    button.success { background: #059669; }
    button.danger { background: #dc2626; }
    button.secondary { background: #475569; }
    .row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; align-items: center; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th { background: #f8fafc; color: #334155; font-size: 12.5px; text-transform: uppercase; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; font-size: 13.5px; }
    .badge { padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 700; display: inline-block; }
    .badge-green { background: #dcfce7; color: #166534; }
    .badge-amber { background: #fef3c7; color: #92400e; }
    .report-box { background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 10px; padding: 14px; margin-top: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <div id="loginView">
      <h2>Master Enterprise Portal — Automation Sign In</h2>
      <p style="color:#64748b;font-size:13.5px;">End-to-End QA Suite: Staff Master, Leave Approval &amp; Payroll Flow</p>
      <div class="row">
        <input id="loginEmail" type="email" placeholder="Admin Email" style="min-width:220px;" />
        <input id="loginPassword" type="password" placeholder="Password" style="min-width:180px;" />
        <button id="btnLogin" type="button" onclick="doLogin()">Sign In</button>
      </div>
      <div id="loginError"></div>
    </div>

    <div id="appView" class="hidden">
      <div class="topbar">
        <div>
          <h2 style="margin:0;">Master Enterprise Suite</h2>
          <small style="color:#64748b;">Logged in as Admin (QA Automated Session)</small>
        </div>
        <button id="btnLogout" class="secondary" type="button" onclick="doLogout()">Logout</button>
      </div>

      <div class="kpis">
        <div class="kpi"><small>Total Staff</small><strong id="kpiStaff">0</strong></div>
        <div class="kpi"><small>Pending Leaves</small><strong id="kpiLeaves">0</strong></div>
        <div class="kpi"><small>Approved Leaves</small><strong id="kpiApproved">0</strong></div>
        <div class="kpi"><small>Payroll Run</small><strong id="kpiPayroll">Pending</strong></div>
      </div>

      <div class="tabs">
        <button id="tabStaff" class="tab-btn active" type="button" onclick="switchTab('staff')">1. Staff Master (CRUD)</button>
        <button id="tabLeave" class="tab-btn" type="button" onclick="switchTab('leave')">2. Leave Approvals</button>
        <button id="tabPayroll" class="tab-btn" type="button" onclick="switchTab('payroll')">3. Payroll &amp; Report</button>
      </div>

      <!-- MODULE 1: STAFF MASTER -->
      <div id="panelStaff">
        <div class="row">
          <input id="empName" type="text" placeholder="Full Name" />
          <select id="empDept">
            <option value="Engineering">Engineering</option>
            <option value="QA Automation">QA Automation</option>
            <option value="Finance">Finance</option>
            <option value="HR Ops">HR Ops</option>
          </select>
          <input id="empRole" type="text" placeholder="Designation" />
          <input id="empSalary" type="number" placeholder="Salary (INR)" style="width:130px;" />
          <select id="empStatus">
            <option value="Active">Active</option>
            <option value="Probation">Probation</option>
          </select>
          <button id="btnSave" type="button" onclick="saveRecord()">Add Staff</button>
        </div>

        <div class="row">
          <input id="searchBox" type="text" placeholder="Search staff by name..." oninput="renderStaffTable()" style="min-width:220px;" />
          <select id="filterDept" onchange="renderStaffTable()">
            <option value="">All Departments</option>
            <option value="Engineering">Engineering</option>
            <option value="QA Automation">QA Automation</option>
            <option value="Finance">Finance</option>
            <option value="HR Ops">HR Ops</option>
          </select>
        </div>

        <table>
          <thead>
            <tr><th>Name</th><th>Department</th><th>Role</th><th>Salary</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody id="tableBody"></tbody>
        </table>
      </div>

      <!-- MODULE 2: LEAVE APPROVALS -->
      <div id="panelLeave" class="hidden">
        <div class="row">
          <select id="leaveEmp"></select>
          <select id="leaveType">
            <option value="Casual Leave">Casual Leave</option>
            <option value="Sick Leave">Sick Leave</option>
            <option value="Earned Leave">Earned Leave</option>
          </select>
          <input id="leaveDays" type="number" value="2" min="1" max="15" style="width:90px;" />
          <input id="leaveReason" type="text" placeholder="Reason" style="min-width:200px;" />
          <button id="btnApplyLeave" type="button" onclick="applyLeave()">Submit Leave Request</button>
        </div>
        <table>
          <thead>
            <tr><th>Employee</th><th>Type</th><th>Days</th><th>Reason</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody id="leaveBody"></tbody>
        </table>
      </div>

      <!-- MODULE 3: PAYROLL & REPORT -->
      <div id="panelPayroll" class="hidden">
        <div class="row">
          <select id="payrollMonth">
            <option value="November 2026">November 2026</option>
            <option value="December 2026">December 2026</option>
          </select>
          <button id="btnRunPayroll" class="success" type="button" onclick="runPayroll()">Generate Monthly Payroll</button>
        </div>
        <div id="payrollOutput" class="hidden report-box">
          <h3 style="margin-top:0;">Payroll &amp; Audit Summary</h3>
          <p id="payrollSummaryText"></p>
          <table>
            <thead>
              <tr><th>Staff</th><th>Department</th><th>Gross</th><th>Net Payable (After 10% Tax)</th></tr>
            </thead>
            <tbody id="payrollBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  </div>

  <script>
    let records = [];
    let leaves = [];
    let editingId = null;

    function doLogin() {
      const email = document.getElementById("loginEmail").value.trim();
      const pass = document.getElementById("loginPassword").value;
      if (email === "admin@demo.example" && pass === "DemoPass@123") {
        document.getElementById("loginError").innerHTML = "";
        document.getElementById("loginView").classList.add("hidden");
        document.getElementById("appView").classList.remove("hidden");
        refreshAll();
      } else {
        document.getElementById("loginError").innerHTML = '<span class="text-danger">Invalid credentials</span>';
      }
    }

    function doLogout() {
      document.getElementById("appView").classList.add("hidden");
      document.getElementById("loginView").classList.remove("hidden");
    }

    function switchTab(tab) {
      document.getElementById("panelStaff").classList.toggle("hidden", tab !== "staff");
      document.getElementById("panelLeave").classList.toggle("hidden", tab !== "leave");
      document.getElementById("panelPayroll").classList.toggle("hidden", tab !== "payroll");
      document.getElementById("tabStaff").classList.toggle("active", tab === "staff");
      document.getElementById("tabLeave").classList.toggle("active", tab === "leave");
      document.getElementById("tabPayroll").classList.toggle("active", tab === "payroll");
      if (tab === "leave") populateLeaveEmployees();
    }

    function saveRecord() {
      const name = document.getElementById("empName").value.trim();
      const dept = document.getElementById("empDept").value;
      const role = document.getElementById("empRole").value.trim();
      const salary = Number(document.getElementById("empSalary").value || 0);
      const status = document.getElementById("empStatus").value;
      if (!name || !role || !salary) return;
      if (editingId !== null) {
        const idx = records.findIndex(r => r.id === editingId);
        if (idx >= 0) records[idx] = { id: editingId, name, dept, role, salary, status };
        editingId = null;
        document.getElementById("btnSave").innerText = "Add Staff";
      } else {
        records.push({ id: Date.now() + Math.floor(Math.random() * 1000), name, dept, role, salary, status });
      }
      document.getElementById("empName").value = "";
      document.getElementById("empRole").value = "";
      document.getElementById("empSalary").value = "";
      refreshAll();
    }

    function editRecord(id) {
      const r = records.find(x => x.id === id);
      if (!r) return;
      editingId = id;
      document.getElementById("empName").value = r.name;
      document.getElementById("empDept").value = r.dept;
      document.getElementById("empRole").value = r.role;
      document.getElementById("empSalary").value = String(r.salary);
      document.getElementById("empStatus").value = r.status;
      document.getElementById("btnSave").innerText = "Update Staff";
    }

    function deleteRecord(id) {
      records = records.filter(x => x.id !== id);
      refreshAll();
    }

    function renderStaffTable() {
      const q = document.getElementById("searchBox").value.trim().toLowerCase();
      const df = document.getElementById("filterDept").value;
      const filtered = records.filter(r => r.name.toLowerCase().includes(q) && (!df || r.dept === df));
      document.getElementById("tableBody").innerHTML = filtered.map(r => \`
        <tr data-name="\${r.name}">
          <td>\${r.name}</td>
          <td>\${r.dept}</td>
          <td>\${r.role}</td>
          <td>₹\${r.salary.toLocaleString()}</td>
          <td><span class="badge \${r.status === 'Active' ? 'badge-green' : 'badge-amber'}">\${r.status}</span></td>
          <td>
            <button type="button" class="secondary" onclick="editRecord(\${r.id})">Edit</button>
            <button type="button" class="danger" onclick="deleteRecord(\${r.id})">Delete</button>
          </td>
        </tr>
      \`).join("");
    }

    function populateLeaveEmployees() {
      const sel = document.getElementById("leaveEmp");
      sel.innerHTML = records.map(r => \`<option value="\${r.name}">\${r.name}</option>\`).join("");
    }

    function applyLeave() {
      const emp = document.getElementById("leaveEmp").value;
      const type = document.getElementById("leaveType").value;
      const days = Number(document.getElementById("leaveDays").value || 1);
      const reason = document.getElementById("leaveReason").value.trim() || "Personal";
      if (!emp) return;
      leaves.push({ id: Date.now() + Math.floor(Math.random() * 1000), emp, type, days, reason, status: "Pending" });
      document.getElementById("leaveReason").value = "";
      refreshAll();
    }

    function approveLeave(id) {
      const l = leaves.find(x => x.id === id);
      if (l) l.status = "Approved";
      refreshAll();
    }

    function renderLeaves() {
      document.getElementById("leaveBody").innerHTML = leaves.map(l => \`
        <tr data-emp="\${l.emp}">
          <td>\${l.emp}</td>
          <td>\${l.type}</td>
          <td>\${l.days}</td>
          <td>\${l.reason}</td>
          <td><span class="badge \${l.status === 'Approved' ? 'badge-green' : 'badge-amber'}">\${l.status}</span></td>
          <td>
            \${l.status === 'Pending' ? \`<button type="button" class="success" onclick="approveLeave(\${l.id})">Approve</button>\` : '✓ Done'}
          </td>
        </tr>
      \`).join("");
    }

    function runPayroll() {
      const month = document.getElementById("payrollMonth").value;
      let totalNet = 0;
      const rows = records.map(r => {
        const net = Math.round(r.salary * 0.9);
        totalNet += net;
        return \`<tr><td>\${r.name}</td><td>\${r.dept}</td><td>₹\${r.salary.toLocaleString()}</td><td><strong>₹\${net.toLocaleString()}</strong></td></tr>\`;
      }).join("");
      document.getElementById("payrollBody").innerHTML = rows;
      document.getElementById("payrollSummaryText").innerText = \`\${month} Payroll Processed for \${records.length} active staff • Total Net Payout: ₹\${totalNet.toLocaleString()}\`;
      document.getElementById("payrollOutput").classList.remove("hidden");
      document.getElementById("kpiPayroll").innerText = "Completed";
    }

    function refreshAll() {
      document.getElementById("kpiStaff").innerText = String(records.length);
      document.getElementById("kpiLeaves").innerText = String(leaves.filter(l => l.status === "Pending").length);
      document.getElementById("kpiApproved").innerText = String(leaves.filter(l => l.status === "Approved").length);
      renderStaffTable();
      renderLeaves();
    }
  </script>
</body>
</html>`;

test.beforeAll(async () => {
  server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(demoPortalHtml);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  if (addr && typeof addr === "object") {
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }
});

test.afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("Full Enterprise E2E Flow: Login -> 5 Staff CRUD -> Leave Approval -> Payroll -> Logout", async ({ page }) => {
  await page.goto(baseUrl);

  // 1. Login
  await setBanner(page, "Step 1/7: Signing into Master Enterprise Portal...");
  await typeField(page, "#loginEmail", "admin@demo.example");
  await typeField(page, "#loginPassword", "DemoPass@123");
  await humanPause(page, 700);
  await page.click("#btnLogin");
  await expect(page.locator("#appView")).toBeVisible();
  expect(await BugDetector.checkForErrors(page, "Login")).toBeNull();
  await humanPause(page, 1000);

  // 2. Create 5 Staff Records
  const staffBatch = [
    { name: "Divya S", dept: "QA Automation", role: "SDET Engineer", salary: "75000", status: "Active" },
    { name: "Karthik R", dept: "Engineering", role: "Tech Lead", salary: "110000", status: "Active" },
    { name: "Priya M", dept: "Finance", role: "Senior Analyst", salary: "68000", status: "Active" },
    { name: "Arun K", dept: "HR Ops", role: "HR Specialist", salary: "55000", status: "Probation" },
    { name: "Vikram T", dept: "Engineering", role: "Backend Dev", salary: "85000", status: "Active" },
  ];

  for (let i = 0; i < staffBatch.length; i++) {
    const s = staffBatch[i];
    await setBanner(page, `Step 2/7: Adding Staff (${i + 1}/5) — ${s.name}`);
    await typeField(page, "#empName", s.name);
    await page.selectOption("#empDept", s.dept);
    await typeField(page, "#empRole", s.role);
    await typeField(page, "#empSalary", s.salary);
    await page.selectOption("#empStatus", s.status);
    await page.click("#btnSave");
    await expect(page.locator(`tr[data-name='${s.name}']`)).toBeVisible();
    await humanPause(page, 700);
  }
  await expect(page.locator("#kpiStaff")).toHaveText("5");

  // 3. Search & Department Filter
  await setBanner(page, "Step 3/7: Testing Search & Department Filter...");
  await typeField(page, "#searchBox", "Divya");
  await expect(page.locator("#tableBody tr")).toHaveCount(1);
  await humanPause(page, 1000);
  await page.fill("#searchBox", "");
  await page.selectOption("#filterDept", "Engineering");
  await expect(page.locator("#tableBody tr")).toHaveCount(2);
  await humanPause(page, 1000);
  await page.selectOption("#filterDept", "");

  // 4. Update & Delete
  await setBanner(page, "Step 4/7: Promoting Divya S & Deleting Exited Record (Arun K)...");
  await page.locator("tr[data-name='Divya S'] button:has-text('Edit')").click();
  await typeField(page, "#empRole", "QA Architect");
  await page.click("#btnSave");
  await expect(page.locator("tr[data-name='Divya S']")).toContainText("QA Architect");
  await humanPause(page, 900);

  await page.locator("tr[data-name='Arun K'] button:has-text('Delete')").click();
  await expect(page.locator("tr[data-name='Arun K']")).toHaveCount(0);
  await expect(page.locator("#kpiStaff")).toHaveText("4");
  await humanPause(page, 1000);

  // 5. Leave Approval Workflow
  await setBanner(page, "Step 5/7: Submitting & Approving Leave Request...");
  await page.click("#tabLeave");
  await page.selectOption("#leaveEmp", "Karthik R");
  await page.selectOption("#leaveType", "Casual Leave");
  await typeField(page, "#leaveReason", "Family Function");
  await page.click("#btnApplyLeave");
  await expect(page.locator("#kpiLeaves")).toHaveText("1");
  await humanPause(page, 1000);

  await page.locator("tr[data-emp='Karthik R'] button:has-text('Approve')").click();
  await expect(page.locator("#kpiLeaves")).toHaveText("0");
  await expect(page.locator("#kpiApproved")).toHaveText("1");
  await humanPause(page, 1100);

  // 6. Payroll & Summary Report
  await setBanner(page, "Step 6/7: Generating Monthly Payroll & Audit Report...");
  await page.click("#tabPayroll");
  await humanPause(page, 800);
  await page.click("#btnRunPayroll");
  await expect(page.locator("#payrollOutput")).toBeVisible();
  await expect(page.locator("#kpiPayroll")).toHaveText("Completed");
  await expect(page.locator("#payrollBody tr")).toHaveCount(4);
  expect(await BugDetector.checkForErrors(page, "Full Enterprise Flow")).toBeNull();
  await humanPause(page, 1600);

  // 7. Logout
  await setBanner(page, "Step 7/7: Signing Out Cleanly — All Checks Passed!");
  await humanPause(page, 900);
  await page.click("#btnLogout");
  await expect(page.locator("#loginView")).toBeVisible();
});
