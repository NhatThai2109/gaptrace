import {
  buildLedger,
  ENGINE_VERSION,
  MAX_SOURCE_BYTES,
  prepareTables,
  suggestColumns,
  type AmountFormat,
  type Ledger,
  type LedgerEntry,
  type PreparedTables,
  type Table,
} from "@gaptrace/engine";
import { readInput } from "../../shared/input.js";
import { diagnostic } from "./diagnostics.js";
import type {
  Command,
  Evidence,
  Fields,
  Item,
  Page,
  Pair,
  Profile,
  Reply,
  Side,
  Source,
} from "./protocol.js";

const send = (message: Reply) => postMessage(message);
type Prepared = Extract<PreparedTables, { status: "READY" }>;
type Result = { input: Prepared; ledger: Ledger; differences: number[] };
let tables: Pair<Table> | undefined;
let result: Result | undefined;

async function read({ data, delimiter }: Source, side: Side) {
  if (typeof data !== "string" && data.size > MAX_SOURCE_BYTES) {
    return diagnostic({ code: "source_too_large" }, side);
  }
  const source = typeof data === "string" ? data : new Uint8Array(await data.arrayBuffer());
  const parsed = readInput(source, delimiter);
  if (parsed.status === "INCONCLUSIVE") return diagnostic(parsed.issue, side);
  if (parsed.table.headers.length < 2)
    return `File ${side.toUpperCase()} needs at least two columns. Check the delimiter.`;
  return parsed.table;
}

function profile(table: Table): Profile {
  const { key, measure } = suggestColumns(table);
  return {
    headers: table.headers,
    count: table.rows.length,
    suggestion: { key: key ?? 0, measure: measure ?? 0, format: "auto" },
  };
}

function mapping(fields: Fields) {
  return { keys: [fields.key], measure: fields.measure };
}
function format(decimal: "dot" | "comma"): AmountFormat {
  return { decimal, group: decimal === "dot" ? "comma" : "dot" };
}

function compare(files: Pair<Table>, { a, b }: Pair<Fields>) {
  const input = prepareTables(
    files.a,
    files.b,
    { a: mapping(a), b: mapping(b) },
    {
      ...(a.format !== "auto" && { a: format(a.format) }),
      ...(b.format !== "auto" && { b: format(b.format) }),
    },
  );
  if (input.status === "INCONCLUSIVE") {
    const issue = input.issues[0];
    return send({
      type: "error",
      stage: "compare",
      message: issue ? diagnostic(issue) : "Review the selected columns.",
    });
  }
  const ledger = buildLedger(input);
  if (ledger.status !== "READY")
    return send({
      type: "error",
      stage: "compare",
      message: "Could not verify the row assignments. Select the files again.",
    });
  const differences: number[] = [];
  ledger.entries.forEach((entry, i) => {
    if (entry.cause !== "matched") differences.push(i);
  });
  result = { input, ledger, differences };
  const { gap, gross, located, explained, unresolvedCount, scale } = ledger;
  send({
    type: "result",
    summary: {
      totals: { a: ledger.a.sum, b: ledger.b.sum },
      scale,
      gap,
      gross,
      located,
      explained,
      unresolvedCount,
      differences: differences.length,
      offsetting: ledger.warnings.some((w) => w.code === "offsetting_entries"),
      zeroGross: ledger.warnings.some((w) => w.code === "zero_gross_differences"),
    },
    entries: entries(result, 0, false),
  });
}

function row(input: Prepared, side: Side, id: number) {
  // B03's parser supplies consecutive logical row numbers.
  const record = input[side].rows[id - 1];
  if (!record || record.row !== id) throw Error("Missing source row");
  return record;
}
function amount(input: Prepared, entry: LedgerEntry, side: Side) {
  const ids = entry[side];
  if (!ids.length) return null;
  return ids.reduce((total, id) => total + row(input, side, id).units, 0n);
}

function entries(
  { input, ledger, differences }: Result,
  start: number,
  onlyDifferences: boolean,
): Page<Item> {
  const total = onlyDifferences ? differences.length : ledger.entries.length;
  const items: Item[] = [];
  for (let i = start; i < Math.min(total, start + 20); i++) {
    const index = onlyDifferences ? differences[i] : i;
    const entry = index === undefined ? undefined : ledger.entries[index];
    if (!entry || index === undefined) throw Error("Invalid entry");
    const first = entry.a[0] ?? entry.b[0];
    if (first === undefined) throw Error("Empty entry");
    const key = row(input, entry.a.length ? "a" : "b", first).key[0];
    if (key === undefined) throw Error("Missing key");
    items.push({
      id: index + 1,
      key,
      cause: entry.cause,
      delta: entry.delta,
      amounts: { a: amount(input, entry, "a"), b: amount(input, entry, "b") },
    });
  }
  return { items, total, start };
}

function evidence({ input, ledger }: Result, id: number, start: number): Page<Evidence> {
  const entry = ledger.entries[id - 1];
  if (!entry) throw Error("Invalid entry");
  const items: Evidence[] = [];
  const total = entry.a.length + entry.b.length;
  for (let i = start; i < Math.min(total, start + 8); i++) {
    const side = i < entry.a.length ? "a" : "b";
    const ref = side === "a" ? entry.a[i] : entry.b[i - entry.a.length];
    if (ref === undefined) throw Error("Missing reference");
    items.push({ side, row: ref, cells: row(input, side, ref).cells });
  }
  return { items, total, start };
}

async function handle(command: Command) {
  switch (command.type) {
    case "read": {
      tables = undefined;
      result = undefined;
      const a = await read(command.sources.a, "a");
      if (typeof a === "string") return send({ type: "error", stage: "read", message: a });
      const b = await read(command.sources.b, "b");
      if (typeof b === "string") return send({ type: "error", stage: "read", message: b });
      tables = { a, b };
      return send({ type: "profiles", profiles: { a: profile(a), b: profile(b) } });
    }
    case "compare":
      result = undefined;
      if (tables) return compare(tables, command.fields);
      break;
    case "entries":
      if (result)
        return send({
          type: "entries",
          entries: entries(result, command.start, command.differences),
        });
      break;
    case "rows":
      if (result)
        return send({
          type: "rows",
          id: command.id,
          rows: evidence(result, command.id, command.start),
        });
      break;
  }
  throw Error("No active comparison");
}

self.onmessage = ({ data }: MessageEvent<Command>) => {
  handle(data).catch(() => {
    tables = undefined;
    result = undefined;
    send({
      type: "error",
      stage: "read",
      message: "Could not read these files. Reopen them or try a smaller pair.",
    });
  });
};
send({ type: "ready", version: ENGINE_VERSION });
