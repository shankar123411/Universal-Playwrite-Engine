import http from "http";
import { test, expect } from "@playwright/test";
import { BugDetector } from "../src/engine/BugDetector";

/**
 * Self-Contained E2E Demo Suite for Universal Playwright Engine 2.0
 * Exercises Login, CRUD (Create, Search, Update, Delete), and BugDetector assertions
 * against an in-memory local HTTP portal without requiring external staging servers.
 */
let server: http.Server;
let baseUrl: string;

const demoPortalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Universal QA Demo Portal</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #f8fafc; margin: 0; padding: 32px; color: #0f172a; }
    .card { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.04); }
    .hidden { display: none; }
    input, select, button { padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 14px; }
    button { background: #1d4ed8; color: #fff; border: none; cursor: pointer; font-weight: 600; }
    button.danger { background: #dc2626; }
    button.secondary { background: #475569; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
    .badge { padding: 3px 8px; border-radius: 999px; background: #dcfce7; color: #166534; font-size: 12px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <div id="loginView">
      <h2>Master QA Demo Portal — Sign In</h2>
      <div class="row">
        <input id="loginEmail" type="email" placeholder="Admin Email" />
        <input id="loginPassword" type="password" placeholder="Password" />
        <button id="btnLogin" type="button" onclick="doLogin()">Sign In</button>
      </div>
      <div id="loginError"></div>
    </div>

    <div id="appView" class="hidden">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2>Employee Master (CRUD Demo)</h2>
        <button id="btnLogout" class="secondary" type="button" onclick="doLogout()">Logout</button>
      </div>

      <div class="row">
        <input id="empName" type="text" placeholder="Full Name" />
        <input id="empDept" type="text" placeholder="Department" />
        <select id="empStatus">
          <option value="Active">Active</option>
          <option value="Probation">Probation</option>
        </select>
        <button id="btnSave" type="button" onclick="saveRecord()">Add Record</button>
      </div>

      <div class="row">
        <input id="searchBox" type="text" placeholder="Search by name..." oninput="renderTable()" />
      </div>

      <table>
        <thead>
          <tr><th>Name</th><th>Department</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody id="tableBody"></tbody>
      </table>
    </div>
  </div>

  <script>
    let records = [
      { id: 1, name: "Karthik R", dept: "Engineering", status: "Active" }
    ];
    let editingId = null;

    function doLogin() {
      const email = document.getElementById("loginEmail").value.trim();
      const pass = document.getElementById("loginPassword").value;
      if (email === "admin@demo.example" && pass === "DemoPass@123") {
        document.getElementById("loginError").innerHTML = "";
        document.getElementById("loginView").classList.add("hidden");
        document.getElementById("appView").classList.remove("hidden");
        renderTable();
      } else {
        document.getElementById("loginError").innerHTML = '<span class="text-danger">Invalid credentials</span>';
      }
    }

    function doLogout() {
      document.getElementById("appView").classList.add("hidden");
      document.getElementById("loginView").classList.remove("hidden");
    }

    function saveRecord() {
      const name = document.getElementById("empName").value.trim();
      const dept = document.getElementById("empDept").value.trim();
      const status = document.getElementById("empStatus").value;
      if (!name || !dept) return;
      if (editingId !== null) {
        const idx = records.findIndex(r => r.id === editingId);
        if (idx >= 0) records[idx] = { id: editingId, name, dept, status };
        editingId = null;
        document.getElementById("btnSave").innerText = "Add Record";
      } else {
        records.push({ id: Date.now(), name, dept, status });
      }
      document.getElementById("empName").value = "";
      document.getElementById("empDept").value = "";
      renderTable();
    }

    function editRecord(id) {
      const r = records.find(x => x.id === id);
      if (!r) return;
      editingId = id;
      document.getElementById("empName").value = r.name;
      document.getElementById("empDept").value = r.dept;
      document.getElementById("empStatus").value = r.status;
      document.getElementById("btnSave").innerText = "Update Record";
    }

    function deleteRecord(id) {
      records = records.filter(x => x.id !== id);
      renderTable();
    }

    function renderTable() {
      const q = document.getElementById("searchBox").value.trim().toLowerCase();
      const tbody = document.getElementById("tableBody");
      const filtered = records.filter(r => r.name.toLowerCase().includes(q));
      tbody.innerHTML = filtered.map(r => \`
        <tr data-name="\${r.name}">
          <td>\${r.name}</td>
          <td>\${r.dept}</td>
          <td><span class="badge">\${r.status}</span></td>
          <td>
            <button type="button" class="secondary" onclick="editRecord(\${r.id})">Edit</button>
            <button type="button" class="danger" onclick="deleteRecord(\${r.id})">Delete</button>
          </td>
        </tr>
      \`).join("");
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

test("Autonomous Demo Flow: Login -> Create -> Search -> Update -> Delete -> BugDetector", async ({ page }) => {
  await page.goto(baseUrl);

  // 1. Login
  await page.fill("#loginEmail", "admin@demo.example");
  await page.fill("#loginPassword", "DemoPass@123");
  await page.click("#btnLogin");
  await expect(page.locator("#appView")).toBeVisible();

  const loginBug = await BugDetector.checkForErrors(page, "Login");
  expect(loginBug).toBeNull();

  // 2. Create
  await page.fill("#empName", "Divya S");
  await page.fill("#empDept", "QA Automation");
  await page.selectOption("#empStatus", "Active");
  await page.click("#btnSave");
  await expect(page.locator("tr[data-name='Divya S']")).toBeVisible();

  // 3. Search
  await page.fill("#searchBox", "Divya");
  await expect(page.locator("#tableBody tr")).toHaveCount(1);

  // 4. Update
  await page.locator("tr[data-name='Divya S'] button:has-text('Edit')").click();
  await page.fill("#empDept", "SDET Lead");
  await page.click("#btnSave");
  await expect(page.locator("tr[data-name='Divya S']")).toContainText("SDET Lead");

  // 5. Delete
  await page.locator("tr[data-name='Divya S'] button:has-text('Delete')").click();
  await expect(page.locator("tr[data-name='Divya S']")).toHaveCount(0);

  const finalBug = await BugDetector.checkForErrors(page, "CRUD Complete");
  expect(finalBug).toBeNull();

  // 6. Logout
  await page.click("#btnLogout");
  await expect(page.locator("#loginView")).toBeVisible();
});
