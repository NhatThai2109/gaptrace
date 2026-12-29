import type { ReportingWindows } from "./instant.js";
import { trimPadding } from "./table.js";

export interface Normalization {
  readonly trim?: boolean;
  readonly nfc?: boolean;
  readonly asciiCase?: boolean;
  readonly leadingZeros?: boolean;
}

export interface LedgerOptions {
  readonly grain?: "posting" | "aggregate";
  readonly normalize?: Normalization;
  /** Nonnegative decimal string in display units. Omit or use "0" to disable. */
  readonly tolerance?: string;
  readonly windows?: ReportingWindows;
}

function record(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  );
}

export function validOptions(options: LedgerOptions): boolean {
  if (
    !record(options) ||
    Object.keys(options).some(
      (k) => k !== "grain" && k !== "normalize" && k !== "tolerance" && k !== "windows",
    )
  )
    return false;
  if (options.grain !== undefined && options.grain !== "posting" && options.grain !== "aggregate")
    return false;
  const rules = options.normalize;
  return (
    rules === undefined ||
    (record(rules) &&
      Object.entries(rules).every(
        ([name, enabled]) =>
          ["trim", "nfc", "asciiCase", "leadingZeros"].includes(name) &&
          typeof enabled === "boolean",
      ))
  );
}

/** Comparison text only. In particular, a numeric-looking ID never becomes a number. */
export function normalizeKey(raw: string, rules: Normalization): string {
  let key = rules.trim ? trimPadding(raw) : raw;
  if (rules.nfc) key = key.normalize("NFC");
  if (rules.asciiCase) key = key.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  if (rules.leadingZeros && /^[0-9]+$/.test(key)) key = key.replace(/^0+(?=[0-9])/, "");
  return key;
}

interface Keyed {
  readonly key: readonly string[];
}
export interface KeyGroup<T> {
  a: T[];
  b: T[];
  collision: boolean;
  repeated: boolean;
}

function different(left: Keyed, right: Keyed) {
  return left.key.some((component, index) => component !== right.key[index]);
}

/** Within-side collapse is ambiguous even when the other source has an exact raw match. */
export function groupKeys<T extends Keyed>(a: readonly T[], b: readonly T[], rules: Normalization) {
  const groups = new Map<string, KeyGroup<T>>();
  function add(side: "a" | "b", row: T) {
    const id = JSON.stringify(row.key.map((k) => normalizeKey(k, rules)));
    let group = groups.get(id);
    if (!group) {
      group = { a: [], b: [], collision: false, repeated: false };
      groups.set(id, group);
    }
    const first = group[side][0];
    if (first) {
      group.repeated = true;
      if (different(first, row)) group.collision = true;
    }
    group[side].push(row);
  }
  for (const row of a) add("a", row);
  for (const row of b) add("b", row);
  return groups.values();
}

export interface KeyPreview {
  repeatedCount: number;
  collisionCount: number;
  changedCount: number;
  examples: { side: "a" | "b"; raw: string; effective: string; collision: boolean }[];
}

/** Single-column worksheet preview. Count groups once and prioritize collisions over edits. */
export function previewKeys(
  a: readonly string[],
  b: readonly string[],
  rules: Normalization,
): KeyPreview {
  const wrap = (raw: string) => ({ key: [raw] as const });
  const preview: KeyPreview = {
    repeatedCount: 0,
    collisionCount: 0,
    changedCount: 0,
    examples: [],
  };
  const changes: KeyPreview["examples"] = [];
  for (const group of groupKeys(a.map(wrap), b.map(wrap), rules)) {
    if (group.repeated) preview.repeatedCount++;
    if (group.collision) preview.collisionCount++;
    for (const side of ["a", "b"] as const) {
      const seen = new Set<string>();
      for (const {
        key: [raw],
      } of group[side]) {
        const effective = normalizeKey(raw, rules);
        if (raw !== effective) preview.changedCount++;
        const examples = group.collision ? preview.examples : changes;
        if (examples.length >= 6 || seen.has(raw) || (raw === effective && !group.collision))
          continue;
        seen.add(raw);
        examples.push({ side, raw, effective, collision: group.collision });
      }
    }
  }
  preview.examples = preview.examples.concat(changes).slice(0, 6);
  return preview;
}
