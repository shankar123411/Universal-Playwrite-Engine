# Universal Playwright Automation Suite & HRMS E2E Flows

A portfolio-ready **Playwright + TypeScript** QA Automation repository featuring:
1. **`Universal-Playwright-Engine/`** — Config-driven, reusable E2E & CRUD testing framework with `SmartFormFiller`, `CrudOrchestrator`, `FlowOrchestrator`, `BugDetector` (DOM validation + HTTP 4xx/5xx crash detection), and a self-contained runnable demo test (`tests/universal_demo_e2e.spec.ts`).
2. **`HRMS_9_Test_Flows_Synced/`** — 9 sanitized end-to-end HRMS & Biometric Attendance test flows (Employee lifecycle, DD-MM-YYYY / YYYY-MM-DD biometric punch imports, grace time, overtime, and audit rules).

## Quick Start (Self-Contained Demo Suite)
```bash
cd Universal-Playwright-Engine
npm install
npx playwright install chromium
npm run test:demo
```

## Running HRMS 9-Flow Suite (Against Staging/Local Target)
```bash
cd HRMS_9_Test_Flows_Synced
npm install
BASE_URL=https://your-hrms-staging.example.com npx playwright test --headed
```
