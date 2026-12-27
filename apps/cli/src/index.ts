import { ENGINE_VERSION } from "@gaptrace/engine";

const args = process.argv.slice(2);

if (args.length === 1 && args[0] === "--version") {
  console.log(`gaptrace ${ENGINE_VERSION}`);
} else {
  console.error("Usage: gaptrace --version");
  process.exitCode = 3;
}
