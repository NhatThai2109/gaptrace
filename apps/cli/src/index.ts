import { version } from "../package.json";
import { check } from "./check.js";
import { bytes, save } from "./files.js";
import { ENGINE_VERSION } from "@gaptrace/engine";
import { renderReport, UnknownMask } from "@gaptrace/reports";
import { compareSources } from "../../shared/compare.js";
import { readInput } from "../../shared/input.js";
import { argumentsForRun, Rejection, usage } from "./flags.js";

type Request = ReturnType<typeof argumentsForRun>;
type Side = "a" | "b";

function reject(issue: { code: string; side?: Side; row?: number; column?: number }): never {
  const fields = [issue.code];
  if (issue.side) fields.push(`file ${issue.side.toUpperCase()}`);
  if (issue.row !== undefined) fields.push(issue.row ? `row ${issue.row}` : "header");
  if (issue.column !== undefined) fields.push(`column ${issue.column}`);
  fields.push(
    issue.code === "ambiguous_format"
      ? `Choose --decimal-${issue.side} dot or comma.`
      : "Check the data and mapping. Use --help for options.",
  );
  throw new Rejection(fields.join(" · "));
}

function load(request: Request, side: Side) {
  const { path, delimiter } = request[side];
  const result = readInput(bytes(path, side), delimiter);
  if (result.status !== "READY") return reject({ ...result.issue, side });
  return result;
}

async function run(request: Request) {
  const a = load(request, "a"),
    b = load(request, "b");
  const comparison = compareSources(
    { a, b },
    {
      a: request.a.fields(a.table),
      b: request.b.fields(b.table),
    },
    request.choices,
    request.hidden,
  );
  if (comparison.status !== "READY")
    return reject(comparison.issues[0] ?? { code: "invalid_input" });
  if (comparison.mask.measure) throw new Rejection("masked_measure · Financial output blocked.");
  const output =
    request.format === "certificate"
      ? await comparison.certificate(
          request.contract === undefined ? undefined : bytes(request.contract, "contract"),
        )
      : renderReport(comparison, request.format);
  if (!request.out) {
    process.stdout.write(output);
    return;
  }
  save(request.out, output);
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "--version")
  console.log(`gaptrace ${version} (engine ${ENGINE_VERSION})`);
else if (args.length === 1 && args[0] === "--help") console.log(usage);
else if (args[0] === "check") {
  const report = await check(args.slice(1));
  process.stdout.write(`${JSON.stringify(report)}\n`);
  process.exitCode = { PASS: 0, FAIL: 1, PASS_WITH_EXCEPTIONS: 2, INCONCLUSIVE: 3 }[report.status];
} else {
  try {
    await run(argumentsForRun(args));
  } catch (err) {
    console.error(
      "INCONCLUSIVE ·",
      err instanceof UnknownMask
        ? "missing_mask · Check the exact column names."
        : err instanceof Rejection
          ? err.message
          : "Comparison failed. Check the files and retry.",
    );
    process.exitCode = 3;
  }
}
