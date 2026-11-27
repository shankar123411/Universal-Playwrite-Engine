const { spawn } = require("child_process");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.clear();
console.log("=================================================================");
console.log("   🤖 MNC-GRADE UNIVERSAL PLAYWRIGHT TEST AUTOMATION ENGINE 2.0  ");
console.log("=================================================================");
console.log("  Select an Automated Testing Mode to Execute:\n");
console.log("  [1] 🔄 Full Autonomous CRUD Cycle (Create ➔ Read ➔ Update ➔ Delete)");
console.log("  [2] 🔗 Multi-Step End-to-End Business Flow (Parent ➔ Child ➔ Reports)");
console.log("  [3] ⚡ Single Module Inspector (Custom Form Validation & Bug Hunt)");
console.log("  [4] 🚀 Run All Test Suites (Full Regression)\n");
console.log("=================================================================");

rl.question("👉 Enter choice (1-4): ", (choice) => {
  rl.close();
  let cmd = "npx";
  let args = ["playwright", "test", "--headed"];

  if (choice.trim() === "1") {
    args.push("tests/universal_crud_runner.spec.ts");
    console.log("\n🚀 Launching Mode 1: Full Autonomous CRUD Engine...\n");
  } else if (choice.trim() === "2") {
    args.push("tests/universal_flow_runner.spec.ts");
    console.log("\n🚀 Launching Mode 2: Multi-Step Business Flow Engine...\n");
  } else if (choice.trim() === "3") {
    args.push("tests/universal_crud_runner.spec.ts");
    console.log("\n🚀 Launching Mode 3: Single Module Inspector...\n");
  } else {
    console.log("\n🚀 Launching Full Regression Suite...\n");
  }

  const proc = spawn(cmd, args, { stdio: "inherit", shell: true, cwd: __dirname });

  proc.on("close", (code) => {
    console.log(`\n🏁 Execution finished with exit code: ${code}`);
  });
});
