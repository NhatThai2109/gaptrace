import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  writeFileSync,
} from "node:fs";
import { ENGINE_VERSION, MAX_SOURCE_BYTES } from "@gaptrace/engine";
import { renderReport } from "@gaptrace/reports";
import { compareSources, MAX_CONTRACT_BYTES } from "../../shared/compare.js";
import { readInput } from "../../shared/input.js";
import { argumentsForRun, Rejection, usage } from "./flags.js";

type Request = ReturnType<typeof argumentsForRun>;
type Side = "a" | "b";

function bytes(path: string, side: Side | "contract") {
  const label = side === "contract" ? "contract" : side.toUpperCase();
  const limit = side === "contract" ? MAX_CONTRACT_BYTES : MAX_SOURCE_BYTES;
  try {
    if (!lstatSync(path).isFile()) throw new Rejection(`regular_file_required · file ${label}`);
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile()) throw new Rejection(`regular_file_required · file ${label}`);
      if (side === "contract" && !stat.size) throw new Rejection("empty_contract");
      if (stat.size > limit)
        throw new Rejection(`source_too_large · file ${label} · maximum ${limit / 1048576} MiB`);
      // Bound the allocation even if the source grows during the read.
      const data = new Uint8Array(stat.size + 1);
      let total = 0;
      while (total < data.length) {
        const n = readSync(fd, data, total, data.length - total, null);
        if (!n) break;
        total += n;
      }
      if (total !== stat.size || fstatSync(fd).mtimeMs !== stat.mtimeMs)
        throw new Rejection(`source_changed · file ${label}. Retry with a stable export.`);
      return data.subarray(0, total);
    } finally {
      closeSync(fd);
    }
  } catch (err) {
    if (err instanceof Rejection) throw err;
    throw new Rejection(`read_failed · file ${label}. Check the path and access rights.`);
  }
}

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
  );
  if (comparison.status !== "READY")
    return reject(comparison.issues[0] ?? { code: "invalid_input" });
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
  try {
    writeFileSync(request.out, output, { flag: "wx", mode: 0o600 });
  } catch {
    throw new Rejection("write_failed. Choose a new file in a writable directory.");
  }
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "--version") console.log(`gaptrace ${ENGINE_VERSION}`);
else if (args.length === 1 && args[0] === "--help") console.log(usage);
else {
  try {
    await run(argumentsForRun(args));
  } catch (err) {
    console.error(
      "INCONCLUSIVE ·",
      err instanceof Rejection ? err.message : "Comparison failed. Check the files and retry.",
    );
    process.exitCode = 3;
  }
}
