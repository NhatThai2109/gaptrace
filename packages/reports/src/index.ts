import { masked, requireVisibleMeasure, type Mask } from "./masking.js";
export { masked, resolveMask, UnknownMask, type Mask } from "./masking.js";
import {
  ENGINE_VERSION,
  type PreparedTables,
  type Ledger,
  type LedgerEntry,
  type LedgerOptions,
} from "@gaptrace/engine";

export type Format = "json" | "markdown" | "csv";
export interface Run {
  input: Extract<PreparedTables, { status: "READY" }>;
  ledger: Ledger;
  choices: LedgerOptions;
  mask?: Mask;
}

const sides = ["a", "b"] as const;
type Side = (typeof sides)[number];
const rules = ["trim", "nfc", "asciiCase", "leadingZeros"] as const;

function enabled({ choices }: Run) {
  return rules.filter((rule) => choices.normalize?.[rule]);
}

function decimal(value: bigint, scale: number) {
  const digits = (value < 0n ? -value : value).toString().padStart(scale + 1, "0");
  return (
    (value < 0n ? "-" : "") +
    (scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits)
  );
}

function json(run: Run) {
  const { input, ledger, choices } = run;
  const source = (side: Side) => {
    const { delimiter, mapping, format, rows } = input[side];
    return { delimiter, mapping, format, rows: rows.length };
  };
  const {
    scale,
    toleranceUnits,
    gap,
    gross,
    located,
    explained,
    itemGross,
    unresolvedCount,
    repeatedCount,
    collisionCount,
    entries,
    warnings,
  } = ledger;
  // Allow-list fields. Do not serialize the prepared rows, keys, paths or headers.
  const data = {
    version: 1,
    engineVersion: ENGINE_VERSION,
    status: ledger.status,
    scale,
    sources: { a: source("a"), b: source("b") },
    options: {
      grain: choices.grain ?? "posting",
      normalize: enabled(run),
      toleranceUnits,
      windows: run.mask?.date ? null : (choices.windows ?? null),
    },
    totals: { a: ledger.a.sum, b: ledger.b.sum, net: gap, gross, located, explained, itemGross },
    unresolvedCount,
    repeatedCount,
    collisionCount,
    entries: entries.map((entry, i) => ({
      id: i + 1,
      ...entry,
      ...(run.mask?.date && { shift: undefined }),
      ...(run.mask?.category && { categorySupport: undefined }),
    })),
    warnings,
  };
  return `${JSON.stringify(data, (_, v: unknown) => (typeof v === "bigint" ? String(v) : v))}\n`;
}

function record(run: Run, side: Side, ref: number) {
  const row = run.input[side].rows[ref - 1];
  if (!row || row.row !== ref || row.key.length !== 1 || row.key[0] === undefined)
    throw Error("Invalid report reference");
  return { key: run.mask?.key ? masked : row.key[0], units: row.units };
}

function notesByEntry(ledger: Ledger) {
  const notes = new Map<number, string[]>();
  for (const warning of ledger.warnings) {
    if (!("entry" in warning)) continue;
    const list = notes.get(warning.entry) ?? [];
    list.push(warning.code);
    notes.set(warning.entry, list);
  }
  return notes;
}

function escaped(char: string) {
  return `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`;
}
// Keep one physical line per record. Expose control and directional characters,
// and escape the escape character so a literal "\u000a" stays distinguishable.
function literal(key: string) {
  return key.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\\]/gu, (c) =>
    c.length === 1 ? escaped(c) : escaped(c[0] as string) + escaped(c[1] as string),
  );
}

function csvCell(text: string) {
  return `"${text.replaceAll('"', '""')}"`;
}

function csv(run: Run) {
  const { ledger } = run;
  const notes = notesByEntry(ledger);
  const lines = ["entry,side,row,cause,key,amount,contribution,copy_of,notes"];
  ledger.entries.forEach((entry, index) => {
    const id = index + 1;
    const support = entry.copyOf;
    for (const side of sides)
      for (const ref of entry[side]) {
        const { key, units } = record(run, side, ref);
        // Treat every key as text, even if whitespace, a BOM or controls hide a
        // formula prefix. The two numeric fields come only from signed BigInts.
        lines.push(
          [
            String(id),
            side.toUpperCase(),
            String(ref),
            entry.cause,
            `'${literal(key).replace(/[;|]/g, escaped)}`,
            decimal(units, ledger.scale),
            decimal(side === "a" ? -units : units, ledger.scale),
            support ? support.side.toUpperCase() + support.row : "",
            notes.get(id)?.join(" ") ?? "",
          ]
            .map(csvCell)
            .join(","),
        );
      }
  });
  return `${lines.join("\r\n")}\r\n`;
}

function describe(entry: LedgerEntry, notes: string[], mask?: Mask) {
  const parts: string[] = [
    entry.cause === "date_cutoff" && entry.shift ? "time_shift" : entry.cause,
  ];
  if (entry.copyOf) parts.push(`copy of ${entry.copyOf.side.toUpperCase()}${entry.copyOf.row}`);
  if (entry.cause === "only_a" || entry.cause === "only_b") parts.push("reason unknown");
  if (entry.factor)
    parts.push(
      `B/A ${entry.factor.numerator}/${entry.factor.denominator} across ${entry.factor.support} keys`,
    );
  if (entry.shift && !mask?.date) {
    parts.push(`time difference ${entry.shift.offsetNs} ns`);
    parts.push(
      `${entry.shift.support} changed timestamp pair${entry.shift.support === 1 ? "" : "s"} in the run`,
    );
  }
  if (entry.categorySupport && !mask?.category)
    parts.push(`category support ${entry.categorySupport}`);
  if (notes.length) parts.push(`notes · ${notes.join(", ")}`);
  return parts.join(" · ");
}

function markdown(run: Run) {
  const { ledger: l, input, choices } = run;
  const money = (v: bigint) => decimal(v, l.scale);
  const notes = notesByEntry(l);
  const lines = [
    "# GapTrace reconciliation",
    "",
    `Net **${money(l.gap)}** · Grouped gross **${money(l.gross)}** · Unresolved groups **${l.unresolvedCount}**`,
    "",
    `Located ${money(l.located)} (${coverage(l.located, l.gross)}) · Explained ${money(l.explained)} (${coverage(l.explained, l.gross)})`,
    "",
    l.itemGross === null
      ? "Item-level gross is unknown."
      : `Item-level gross ${money(l.itemGross)}.`,
    "",
    `Engine ${ENGINE_VERSION} · Scale ${l.scale} · ${choices.grain ?? "posting"} · ${enabled(run).join(", ") || "raw keys"} · Tolerance ${money(l.toleranceUnits)}`,
    "",
  ];
  for (const side of sides) {
    const { mapping, rows, delimiter, format } = input[side];
    const period = run.mask?.date ? undefined : choices.windows?.[side];
    const columns = [`key ${mapping.keys[0]}`, `amount ${mapping.measure}`];
    if (mapping.date) columns.push(`time ${mapping.date}`);
    if (mapping.category) columns.push(`category ${mapping.category}`);
    lines.push(
      `- ${side.toUpperCase()} · ${rows.length} rows · total ${money(l[side].sum)} · ${delimiter} · ${columns.join(", ")} · decimal ${format.decimal}, grouping ${format.group}` +
        (period ? ` · from ${period.start} until ${period.end} (exclusive)` : ""),
    );
  }
  for (const w of l.warnings)
    if (!("entry" in w)) {
      lines.push(
        "",
        w.code === "offsetting_entries"
          ? "**Offsetting entries. Net alone hides differences.**"
          : "**Differences remain at zero gross.**",
      );
    }
  lines.push(
    "",
    "## Entries",
    "",
    "Each reference starts at 1 after the header. Change is B minus A. Notes and supporting copies add no amount.",
    "",
    "| Entry | A rows and keys | B rows and keys | Change | Finding and evidence |",
    "|---:|---|---|---:|---|",
  );
  l.entries.forEach((entry, i) => {
    const refs = (side: Side) =>
      entry[side]
        .map((ref) => {
          const { key } = record(run, side, ref);
          // Inline code is delimited by fixed backticks. No user-supplied ticks,
          // table boundaries, markup, line breaks or character references survive.
          const safe = literal(key).replace(/[`|<>&]/g, escaped);
          return `${side.toUpperCase() + ref} \`"${safe}"\``;
        })
        .join(", ") || "—";
    lines.push(
      `| ${i + 1} | ${refs("a")} | ${refs("b")} | ${money(entry.delta)} | ${describe(entry, notes.get(i + 1) ?? [], run.mask)} |`,
    );
  });
  return `${lines.join("\n")}\n`;
}

export function renderReport(run: Run, format: Format) {
  requireVisibleMeasure(run.mask);
  switch (format) {
    case "csv":
      return csv(run);
    case "markdown":
      return markdown(run);
    case "json":
      return json(run);
  }
}

export function coverage(part: bigint, gross: bigint) {
  if (gross === 0n) return "N/A";
  const tenths = (part * 1000n + gross / 2n) / gross;
  if (part > 0n && tenths === 0n) return "<0.1%";
  if (part < gross && tenths === 1000n) return ">99.9%";
  return `${tenths / 10n}${tenths % 10n ? `.${tenths % 10n}` : ""}%`;
}

export { renderCertificate } from "./certificate.js";
export { repairTemplates } from "./repair-templates.js";
