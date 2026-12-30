import { runnerImport } from "vite";

const { module: study } = await runnerImport("./bench/gapbench/evaluate.ts");
const {
  module: { encode, splits },
} = await runnerImport("./bench/gapbench/corpus.ts");
const args = process.argv.slice(2);
if (!args.length) console.log(encode(study.evaluate(), 2));
else if (args.length === 3 && args[0] === "--case")
  console.log(encode(study.replay(Number(args[1]), args[2]), 2));
else if (args.length === 1 && args[0] === "--rows") {
  const data = study.frozen();
  for (const split of splits) {
    for (const row of study.observations(data[split])) console.log(encode({ split, ...row }));
  }
} else throw new Error("Expected no arguments, --rows, or --case SEED TEMPLATE");
