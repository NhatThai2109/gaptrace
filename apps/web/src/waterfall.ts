import type { LedgerCause, LedgerEntry } from "@gaptrace/engine";

// Stable display order. A supported paired shift and a one-sided cutoff
// share a schema cause, but answer different questions in the worksheet.
export const labels = {
  duplicate: "Duplicate copy",
  key_format: "Key formatting",
  sign: "Opposite signs",
  factor: "Constant factor",
  rounding: "Possible rounding",
  changed: "Value changed",
  time_shift: "Time shift",
  date_cutoff: "Reporting cutoff",
  category_filter: "Absent category",
  only_a: "Only in A",
  only_b: "Only in B",
  unexplained: "Unresolved",
  matched: "Matched",
} satisfies Record<LedgerCause | "time_shift", string>;
export type Finding = keyof typeof labels;
export type Filter = Finding | "all" | "review";
export interface Group {
  finding: Finding;
  count: number;
  rows: number;
  net: bigint;
  gross: bigint;
}

export function findingOf(
  entry: Pick<LedgerEntry, "cause"> & { shift?: LedgerEntry["shift"] },
): Finding {
  return entry.cause === "date_cutoff" && entry.shift ? "time_shift" : entry.cause;
}

// Index the complete partition once in the worker. The UI receives aggregate
// numbers only. Warning codes and copyOf references never add contributions.
export function indexFindings(entries: readonly LedgerEntry[]) {
  const indices = new Map<Finding, number[]>();
  const byCause = new Map<Finding, Group>();
  entries.forEach((entry, i) => {
    const finding = findingOf(entry);
    let group = byCause.get(finding);
    if (!group) {
      group = { finding, count: 0, rows: 0, net: 0n, gross: 0n };
      byCause.set(finding, group);
      indices.set(finding, []);
    }
    indices.get(finding)?.push(i);
    group.count++;
    group.rows += entry.a.length + entry.b.length;
    group.net += entry.delta;
    group.gross += entry.delta < 0n ? -entry.delta : entry.delta;
  });
  const groups: Group[] = [];
  for (const key of Object.keys(labels) as Finding[]) {
    const group = byCause.get(key);
    if (group) groups.push(group);
  }
  return { groups, indices };
}

export function coverage(part: bigint, gross: bigint) {
  if (gross === 0n) return "N/A";
  const tenths = (part * 1000n + gross / 2n) / gross;
  if (part > 0n && tenths === 0n) return "<0.1%";
  if (part < gross && tenths === 1000n) return ">99.9%";
  return `${tenths / 10n}${tenths % 10n ? `.${tenths % 10n}` : ""}%`;
}

export function amount(value: bigint | null, scale: number, signed = false) {
  if (value === null) return "—";
  const sign = value < 0n ? "−" : signed && value > 0n ? "+" : "";
  const text = (value < 0n ? -value : value).toString().padStart(scale + 1, "0");
  const point = text.length - scale;
  return (
    sign + digits.format(BigInt(text.slice(0, point))) + (scale ? `.${text.slice(point)}` : "")
  );
}
const digits = new Intl.NumberFormat("en-US");

export interface Step {
  from: bigint;
  to: bigint;
  group?: Group;
  side?: "a" | "b";
}
export function waterfall(start: bigint, groups: readonly Group[]) {
  let total = start;
  let min = start < 0n ? start : 0n;
  let max = start > 0n ? start : 0n;
  const steps: Step[] = [{ side: "a", from: 0n, to: start }];
  for (const group of groups) {
    if (group.finding === "matched") continue;
    const from = total;
    total += group.net;
    if (total > max) max = total;
    if (total < min) min = total;
    steps.push({ from, to: total, group });
  }
  steps.push({ side: "b", from: 0n, to: total });
  // The only bounded conversion is the SVG coordinate, in hundredths of
  // a percent. Reserve space at both ends for zero and subpixel markers.
  const position = (x: bigint) =>
    min === max ? 50 : Number(200n + ((x - min) * 9600n) / (max - min)) / 100;
  return { steps, position };
}
