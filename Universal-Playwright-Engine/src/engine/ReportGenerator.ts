import { EngineResult } from "../types/framework.types";

export class ReportGenerator {
  public static printSummary(projectName: string, results: EngineResult[]): void {
    console.log("\n=======================================================");
    console.log(`📊 UNIVERSAL TEST ENGINE SUMMARY: ${projectName.toUpperCase()}`);
    console.log("=======================================================");

    let passed = 0;
    let failed = 0;

    results.forEach((res, i) => {
      if (res.success) {
        passed++;
        console.log(`  ✓ [${i + 1}] ${res.stepName} — PASSED`);
      } else {
        failed++;
        console.log(`  ✘ [${i + 1}] ${res.stepName} — FAILED`);
        console.log(`      Message: ${res.message}`);
        if (res.errorDetails) console.log(`      Details: ${res.errorDetails}`);
      }
    });

    console.log("-------------------------------------------------------");
    console.log(`  TOTAL STEPS: ${results.length} | PASSED: ${passed} | FAILED: ${failed}`);
    console.log("=======================================================\n");
  }
}
