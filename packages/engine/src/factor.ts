import type { PreparedRow } from "./mapping.js";
import type { Finding } from "./postings.js";

function gcd(a: bigint, b: bigint) {
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

/**
 * Called after posting assignment. Only a unique key on both sides can yield
 * "changed" in posting mode, so each candidate contributes one independent key.
 * A conflicting pair vetoes the entire ratio before any entry is relabeled.
 */
export function applyFactors(
  findings: Finding[],
  a: readonly PreparedRow[],
  b: readonly PreparedRow[],
) {
  const candidates: Finding[] = [];
  let firstA = 0n;
  let firstB = 0n;
  let varied = false;
  for (const finding of findings) {
    const { entry } = finding;
    if (entry.cause !== "changed") continue;
    const [left] = entry.a;
    const [right] = entry.b;
    if (!left || !right || entry.a.length !== 1 || entry.b.length !== 1) continue;
    const x = a[left - 1]?.units;
    const y = b[right - 1]?.units;
    if (x === undefined || y === undefined || x * y <= 0n) continue;
    const ax = x < 0n ? -x : x;
    const ay = y < 0n ? -y : y;
    if (candidates.length === 0) {
      firstA = ax;
      firstB = ay;
    } else {
      if (firstA * ay !== firstB * ax) return;
      varied ||= firstA !== ax && firstB !== ay;
    }
    candidates.push(finding);
  }

  const support = candidates.length;
  if (support < 2) return;
  const divisor = gcd(firstA, firstB);
  const factor = { numerator: firstB / divisor, denominator: firstA / divisor, support, varied };
  const supported = support >= 3 && varied;
  for (const finding of candidates) {
    finding.entry = { ...finding.entry, factor, cause: supported ? "factor" : "changed" };
    if (!supported) finding.notes.push("factor_hint");
  }
}
