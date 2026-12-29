import { repairSession } from "./repair-session.js";
import { masked, renderReport, type Mask } from "@gaptrace/reports";
import { compareSources, MAX_CONTRACT_BYTES } from "../../shared/compare.js";
import { indexFindings, type Filter } from "./waterfall.js";
import {
  previewKeys,
  normalizeKey,
  ENGINE_VERSION,
  MAX_SOURCE_BYTES,
  suggestColumns,
  type Ledger,
  type LedgerEntry,
  type PreparedTables,
  type Table,
} from "@gaptrace/engine";
import { readInput, type AcceptedSource } from "../../shared/input.js";
import { diagnostic } from "./diagnostics.js";
import type {
  Command,
  Choices,
  EntryNote,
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
type Result = {
  input: Prepared;
  mask: Mask;
  ledger: Ledger;
  certificate: (contract?: Uint8Array<ArrayBuffer>) => Promise<string>;
  differences: number[];
  indices: ReturnType<typeof indexFindings>["indices"];
  choices: Choices;
  notes: Map<number, EntryNote[]>;
};
let sources: Pair<AcceptedSource> | undefined;
let reviewing = false;
let result: Result | undefined;
let session: ReturnType<typeof repairSession>;

async function read({ data, delimiter }: Source, side: Side) {
  if (typeof data !== "string" && data.size > MAX_SOURCE_BYTES) {
    return diagnostic({ code: "source_too_large" }, side);
  }
  const source = typeof data === "string" ? data : new Uint8Array(await data.arrayBuffer());
  const parsed = readInput(source, delimiter);
  if (parsed.status === "INCONCLUSIVE") return diagnostic(parsed.issue, side);
  if (parsed.table.headers.length < 2)
    return `File ${side.toUpperCase()} needs at least two columns. Check the delimiter.`;
  return parsed;
}

function profile(table: Table): Profile {
  const { key, measure } = suggestColumns(table);
  return {
    headers: table.headers,
    count: table.rows.length,
    suggestion: { key: key ?? 0, measure: measure ?? 0, date: 0, category: 0, format: "auto" },
  };
}

function preview(files: Pair<AcceptedSource>, cmd: Extract<Command, { type: "preview" }>) {
  const column = (table: Table, key: number) => table.rows.map((row) => row.cells[key - 1] ?? "");
  const a = column(files.a.table, cmd.a);
  const b = column(files.b.table, cmd.b);
  const current = previewKeys(a, b, cmd.rules);
  // One NFC merge can enlarge an existing collision without increasing
  // the collision count. Compare distinct active keys on each side.
  const withNfc = { ...cmd.rules, nfc: true };
  const nfcRisk =
    !cmd.rules.nfc &&
    [a, b].some((values) => {
      const origins = new Map<string, string>();
      for (const raw of values) {
        const currentKey = normalizeKey(raw, cmd.rules);
        const normalized = normalizeKey(raw, withNfc);
        const previous = origins.get(normalized);
        if (previous !== undefined && previous !== currentKey) return true;
        origins.set(normalized, currentKey);
      }
      return false;
    });
  if (cmd.hideKey) current.examples = [];
  cmd.reply.postMessage({ ...current, token: cmd.token, nfcRisk });
  cmd.reply.close();
}

function compare(
  files: Pair<AcceptedSource>,
  fields: Pair<Fields>,
  choices: Choices,
  hidden: string[],
) {
  const run = compareSources(files, fields, choices, hidden);
  if (run.status === "INCONCLUSIVE" && run.stage === "input") {
    const issue = run.issues[0];
    return send({
      type: "error",
      stage: "compare",
      message: issue ? diagnostic(issue) : "Review the selected columns.",
    });
  }
  if (run.status !== "READY") {
    const precision =
      run.scale === 0
        ? "Use a whole number."
        : `Use a decimal point and at most ${run.scale} decimal ${run.scale === 1 ? "place" : "places"}.`;
    return send({
      type: "error",
      stage: "compare",
      message:
        run.issues[0]?.code === "invalid_windows"
          ? "Check both reporting windows. Use valid dates with seconds and a UTC offset. Each end must follow its start."
          : run.issues[0]?.code === "invalid_tolerance"
            ? `Enter a nonnegative rounding tolerance without grouping or extra leading zeros. ${precision}`
            : "Could not verify the row assignments. Select the files again.",
    });
  }
  reviewing = false;
  const { ledger } = run;
  const notes = new Map<number, EntryNote[]>();
  for (const warning of ledger.warnings) {
    if ("entry" in warning) {
      const list = notes.get(warning.entry) ?? [];
      list.push(warning.code);
      notes.set(warning.entry, list);
    }
  }
  const differences: number[] = [];
  ledger.entries.forEach((entry, i) => {
    if (entry.cause !== "matched" || notes.has(i + 1)) differences.push(i);
  });
  const { groups, indices } = indexFindings(ledger.entries);
  // Leave no financial result or repair session available for follow-up requests.
  if (run.mask.measure) {
    return send({
      type: "counts",
      counts: {
        groups: groups.map(({ finding, count, rows }) => ({ finding, count, rows })),
        differences: differences.length,
        unresolvedCount: ledger.unresolvedCount,
      },
    });
  }
  result = { ...run, differences, notes, indices };
  const period = { start: masked, end: masked };
  const { gap, gross, located, explained, unresolvedCount, scale } = ledger;
  send({
    type: "result",
    summary: {
      groups,
      choices:
        run.mask.date && choices.windows
          ? { ...choices, windows: { a: period, b: period } }
          : choices,
      toleranceUnits: ledger.toleranceUnits,
      repeatedCount: ledger.repeatedCount,
      collisionCount: ledger.collisionCount,
      unknownGross: ledger.itemGross === null,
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
    entries: entries(result, 0, "all"),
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
  { input, ledger, differences, indices, choices, notes, mask }: Result,
  start: number,
  filter: Filter,
): Page<Item> {
  const selection =
    filter === "all" ? undefined : filter === "review" ? differences : (indices.get(filter) ?? []);
  const total = selection?.length ?? ledger.entries.length;
  const items: Item[] = [];
  for (let i = start; i < Math.min(total, start + 20); i++) {
    const index = selection ? selection[i] : i;
    const entry = index === undefined ? undefined : ledger.entries[index];
    if (!entry || index === undefined) throw Error("Invalid entry");
    const first = entry.a[0] ?? entry.b[0];
    if (first === undefined) throw Error("Empty entry");
    const key = row(input, entry.a.length ? "a" : "b", first).key[0];
    if (key === undefined) throw Error("Missing key");
    items.push({
      id: index + 1,
      key: mask.key ? null : normalizeKey(key, choices.normalize),
      notes: notes.get(index + 1) ?? [],
      copyOf: entry.copyOf,
      factor: entry.factor,
      shift: mask.date && entry.shift ? "masked" : entry.shift,
      categorySupport: mask.category ? undefined : entry.categorySupport,
      cause: entry.cause,
      delta: entry.delta,
      amounts: { a: amount(input, entry, "a"), b: amount(input, entry, "b") },
    });
  }
  return { items, total, start };
}

function evidence({ input, ledger, mask }: Result, id: number, start: number): Page<Evidence> {
  const entry = ledger.entries[id - 1];
  if (!entry) throw Error("Invalid entry");
  const items: Evidence[] = [];
  const total = entry.a.length + entry.b.length;
  for (let i = start; i < Math.min(total, start + 8); i++) {
    const side = i < entry.a.length ? "a" : "b";
    const ref = side === "a" ? entry.a[i] : entry.b[i - entry.a.length];
    if (ref === undefined) throw Error("Missing reference");
    const cells = row(input, side, ref).cells.map((value, i) =>
      mask.hidden.has(input[side].headers[i] ?? "") ? masked : value,
    );
    items.push({ side, row: ref, cells });
  }
  return { items, total, start };
}

async function download(
  run: Result,
  files: Pair<AcceptedSource>,
  { format, contract }: Extract<Command, { type: "report" }>,
) {
  if (format === "source-a" || format === "source-b") {
    const source = files[format === "source-a" ? "a" : "b"];
    if (run.mask.hidden.size || !source.fromText) return null;
    return new Blob([source.bytes], { type: "text/plain;charset=utf-8" });
  }
  if (format === "certificate") {
    if (contract && (!contract.size || contract.size > MAX_CONTRACT_BYTES)) return null;
    const bytes = contract ? new Uint8Array(await contract.arrayBuffer()) : undefined;
    const certificate = await run.certificate(bytes);
    return new Blob([certificate], { type: "application/json;charset=utf-8" });
  }
  const mime = { json: "application/json", csv: "text/csv", markdown: "text/markdown" };
  return new Blob([renderReport(run, format)], { type: `${mime[format]};charset=utf-8` });
}

async function handle(command: Command) {
  switch (command.type) {
    case "read": {
      sources = undefined;
      result = undefined;
      session = undefined;
      const a = await read(command.sources.a, "a");
      if (typeof a === "string") return send({ type: "error", stage: "read", message: a });
      const b = await read(command.sources.b, "b");
      if (typeof b === "string") return send({ type: "error", stage: "read", message: b });
      sources = { a, b };
      reviewing = true;
      return send({ type: "profiles", profiles: { a: profile(a.table), b: profile(b.table) } });
    }
    case "preview":
      if (sources && reviewing) return preview(sources, command);
      command.reply?.close();
      return;
    case "discard":
      reviewing = true;
      result = undefined;
      session = undefined;
      return;
    case "compare":
      if (!reviewing) return;
      result = undefined;
      session = undefined;
      if (sources) return compare(sources, command.fields, command.choices, command.hidden);
      break;
    case "repairs": {
      const { change, request } = command;
      if (change.action === "close") {
        session = undefined;
        return;
      }
      try {
        if (change.action === "open") {
          session = result && repairSession(result.input, result.choices, change.side);
        }
        const view = session?.(change);
        if (view) return send({ type: "repairs", request, view });
      } catch {
        // A failed simulation cannot replace the original comparison or enable export of a copy.
      }
      session = undefined;
      return send({ type: "repairs", request, view: null });
    }
    case "report": {
      const { request, format } = command;
      let file: Blob | null = null;
      try {
        if (result && sources) file = await download(result, sources, command);
      } catch {
        // A failed download must never replace the ledger or fall back to raw cells.
      }
      return send({ type: "report", request, format, file });
    }
    case "entries":
      if (result)
        return send({
          type: "entries",
          request: command.request,
          entries: entries(result, command.start, command.filter),
        });
      break;
    case "rows":
      if (result)
        return send({
          type: "rows",
          id: command.id,
          request: command.request,
          rows: evidence(result, command.id, command.start),
        });
      break;
  }
  throw Error("No active comparison");
}

self.onmessage = ({ data }: MessageEvent<Command>) => {
  handle(data).catch(() => {
    sources = undefined;
    result = undefined;
    session = undefined;
    send({
      type: "error",
      stage: "read",
      message: "Could not read these files. Reopen them or try a smaller pair.",
    });
  });
};
send({ type: "ready", version: ENGINE_VERSION });
