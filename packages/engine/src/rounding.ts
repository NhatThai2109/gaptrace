import { toUnits } from "./amount.js";
import type { Finding } from "./postings.js";

// Contract money literals use an ungrouped decimal point, regardless of file formats.
export function parseTolerance(raw: unknown, scale: number): bigint | undefined {
  if (raw === undefined) return 0n;
  if (typeof raw !== "string") return undefined;
  const match = /^(0|[1-9][0-9]{0,55})(?:\.([0-9]{1,12}))?$/.exec(raw);
  if (!match?.[1]) return undefined;
  const fraction = match[2] ?? "";
  if (fraction.length > scale) return undefined;
  return toUnits({ digits: match[1] + fraction, precision: fraction.length }, scale);
}

/** Only runs on individual postings after sign and full-set factor assessment. */
export function applyTolerance(findings: Finding[], tolerance: bigint) {
  if (tolerance <= 0n) return;
  for (const finding of findings) {
    const { entry } = finding;
    const { cause, delta } = entry;
    if (delta === 0n || delta > tolerance || delta < -tolerance) continue;
    if (cause === "changed") finding.entry = { ...entry, cause: "rounding" };
    else if (cause === "sign" || cause === "factor") finding.notes.push("within_tolerance");
  }
}
