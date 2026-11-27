# Universal Playwright Automated Testing Framework (Engine 2.0)

An enterprise-grade, config-driven, reusable Playwright Test Automation Engine designed to automate **CRUD Operations** and **Multi-Step End-to-End Business Flows** across any Web Application, ERP, or Custom Portal.

---

## 🌟 Key Features

1. **Dual Execution Modes:**
   - 🔄 **Automated CRUD Engine:** Test standalone Create, Read (Table search & verification), Update, and Delete operations for any resource.
   - 🔗 **Automated Multi-Step Flow Engine:** Test complex multi-step interconnected business lifecycles (e.g. Vendor -> PO -> GRN -> Payment) with dynamic parent-child context variable passing.

2. **Smart Field Auto-Filler & Status Matcher:**
   - Auto-detects input types (text, tel, email, number, date, time, textarea, select, status).
   - Smart option matcher for status fields (active, pending, completed, processed, approved, in_progress).
   - Supports both native <select> dropdowns AND custom non-native dropdown components (Alpine, Choices, Filament, React-Select).

3. **Strict Bug & Error Inspector (Zero Fake Passes):**
   - Continuously inspects page DOM for validation errors (e.g. "The X field is required", red error banners).
   - Monitors HTTP responses for 4xx/5xx server crashes (500 Internal Server Error, 422 Unprocessable Entity).
   - Takes instantaneous full-page failure screenshots saved in test-results/.
   - Halts execution with detailed error trace (100% Genuine Audit Verification).

---

## 📁 Repository Structure

```
Universal-Playwright-Engine/
├── src/
│   ├── engine/
│   │   ├── SmartFormFiller.ts   # Auto-detects & fills text, selects, dates, status fields
│   │   ├── CrudOrchestrator.ts  # Executes CRUD automation pipeline
│   │   ├── FlowOrchestrator.ts  # Manages multi-step parent-child flows & context sharing
│   │   ├── BugDetector.ts       # Strict DOM/Network error inspector & screenshot logger
│   │   └── ReportGenerator.ts   # Execution audit trail summary generator
│   └── types/
│       └── framework.types.ts   # TypeScript interfaces for steps, fields, and flow context
├── config/
│   ├── sample_crud_config.json  # Configuration for CRUD operations
│   └── sample_p2p_flow.json     # Configuration for multi-step P2P flow
└── tests/
    ├── universal_crud_runner.spec.ts # Runner for CRUD testing
    └── universal_flow_runner.spec.ts # Runner for Flow testing
```

---

## 🚀 Execution Commands

```bash
# Run Automated CRUD Suite
npm run test:crud

# Run Automated Multi-Step Flow Suite
npm run test:flow

# Run All Suites
npm run test:all

# View HTML Test Report
npm run report
```

---

## 📄 License & Ownership
Created by **Shankar M** — Automation Test Engineer. Free for commercial & open-source reusability.
