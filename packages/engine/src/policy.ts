import { instant } from "./instant.js";
import { buildLedger, type Ledger, type LedgerCause } from "./ledger.js";
import type { LedgerOptions } from "./identity.js";
import type { PreparedTables } from "./mapping.js";
import { parseTolerance } from "./rounding.js";

type Cause = Exclude<LedgerCause, "matched" | "unexplained">;
const causes: readonly Cause[] = [
  "duplicate",
  "key_format",
  "category_filter",
  "date_cutoff",
  "factor",
  "sign",
  "rounding",
  "changed",
  "only_a",
  "only_b",
];

interface Limit {
  readonly cause: Cause;
  readonly maxGross: string;
  readonly maxEntries: number;
}

interface Binding {
  readonly hashA: string;
  readonly hashB: string;
}

interface Exception extends Binding {
  readonly entry: number;
  readonly cause: Cause;
  readonly owner: string;
  readonly reason: string;
  readonly expires: string;
  readonly maxAmount: string;
}

export interface PolicyRules {
  readonly limits: readonly Limit[];
  readonly exceptions: readonly Exception[];
}

type Violation =
  | {
      code:
        | "overlap"
        | "missing_target"
        | "cause_mismatch"
        | "source_mismatch"
        | "expired"
        | "over_cap";
      entry: number;
    }
  | { code: "unresolved" }
  | { code: "count_limit" | "gross_limit"; cause: Cause };

interface Exposure {
  cause: Cause;
  entries: number;
  gross: bigint;
}

export type Decision =
  | {
      status: "INCONCLUSIVE";
      reason: "invalid_rules" | "invalid_input" | "invalid_as_of" | "missing_as_of";
    }
  | {
      status: "PASS" | "PASS_WITH_EXCEPTIONS" | "FAIL";
      ledger: Ledger;
      applied: number[];
      remaining: Exposure[];
      violations: Violation[];
    };

export function validPolicyDate(value: unknown): value is string {
  return (
    typeof value === "string" && value.length === 10 && instant(`${value}T00:00:00Z`) !== undefined
  );
}

function bound(value: Binding) {
  return [value.hashA, value.hashB].every(
    (hash) => typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash),
  );
}
function magnitude(delta: bigint) {
  return delta < 0n ? -delta : delta;
}
function nonBlank(value: string) {
  return typeof value === "string" && /\S/.test(value) && [...value].length <= 512;
}

// The CLI validates the complete document against its closed schema. Check the
// typed rules again here before doing arithmetic, including exact scale.
function compile(rules: PolicyRules, scale: number) {
  if (
    !Array.isArray(rules?.limits) ||
    !Array.isArray(rules.exceptions) ||
    rules.limits.length > causes.length ||
    rules.exceptions.length > 1000
  )
    return;
  const limits = new Map<Cause, Exposure>();
  for (const rule of rules.limits) {
    if (
      !rule ||
      !causes.includes(rule.cause) ||
      limits.has(rule.cause) ||
      !Number.isInteger(rule.maxEntries) ||
      rule.maxEntries < 0 ||
      rule.maxEntries > 400000 ||
      typeof rule.maxGross !== "string"
    )
      return;
    const gross = parseTolerance(rule.maxGross, scale);
    if (gross === undefined) return;
    limits.set(rule.cause, { cause: rule.cause, entries: rule.maxEntries, gross });
  }

  // Record conflicts before applying anything, so list order cannot choose a winner.
  const targets = new Map<number, { rule: Exception; cap: bigint } | null>();
  for (const rule of rules.exceptions) {
    if (
      !rule ||
      !causes.includes(rule.cause) ||
      !bound(rule) ||
      !Number.isInteger(rule.entry) ||
      rule.entry < 1 ||
      rule.entry > 400000 ||
      !nonBlank(rule.owner) ||
      !nonBlank(rule.reason) ||
      !validPolicyDate(rule.expires) ||
      typeof rule.maxAmount !== "string"
    )
      return;
    const cap = parseTolerance(rule.maxAmount, scale);
    if (cap === undefined) return;
    targets.set(rule.entry, targets.has(rule.entry) ? null : { rule, cap });
  }
  return { limits, targets };
}

function exceptionFailure(
  rule: Exception,
  cap: bigint,
  ledger: Ledger,
  files: Binding,
  asOf: string,
) {
  const entry = ledger.entries[rule.entry - 1];
  if (!entry) return "missing_target";
  if (rule.hashA !== files.hashA || rule.hashB !== files.hashB) return "source_mismatch";
  if (rule.cause !== entry.cause) return "cause_mismatch";
  if (asOf > rule.expires) return "expired";
  if (magnitude(entry.delta) > cap) return "over_cap";
  return;
}

/** Always construct the ledger from prepared input. A certificate or a
 * caller-supplied list of favorable entries cannot serve as a decision. */
export function evaluatePolicy(
  input: PreparedTables,
  options: LedgerOptions,
  rules: PolicyRules,
  files: Binding & { asOf?: string },
): Decision {
  if (input.status !== "READY" || !bound(files))
    return { status: "INCONCLUSIVE", reason: "invalid_input" };
  const ledger = buildLedger(input, options);
  if (ledger.status !== "READY") return { status: "INCONCLUSIVE", reason: "invalid_input" };
  const policy = compile(rules, ledger.scale);
  if (!policy) return { status: "INCONCLUSIVE", reason: "invalid_rules" };
  if (files.asOf !== undefined && !validPolicyDate(files.asOf))
    return { status: "INCONCLUSIVE", reason: "invalid_as_of" };
  if (policy.targets.size && files.asOf === undefined)
    return { status: "INCONCLUSIVE", reason: "missing_as_of" };

  const violations: Violation[] = [];
  const applied = new Set<number>();
  if (ledger.unresolvedCount) violations.push({ code: "unresolved" });
  if (files.asOf !== undefined) {
    for (const [entry, target] of [...policy.targets].sort(([a], [b]) => a - b)) {
      const code = target
        ? exceptionFailure(target.rule, target.cap, ledger, files, files.asOf)
        : "overlap";
      if (code) violations.push({ entry, code });
      else applied.add(entry);
    }
  }

  const totals = new Map<Cause, Exposure>();
  for (const [index, { cause, delta }] of ledger.entries.entries()) {
    if (cause === "matched" || cause === "unexplained" || applied.has(index + 1)) continue;
    const group = totals.get(cause) ?? { cause, entries: 0, gross: 0n };
    group.entries++;
    group.gross += magnitude(delta);
    totals.set(cause, group);
  }
  const remaining: Exposure[] = [];
  for (const cause of causes) {
    const exposure = totals.get(cause);
    if (!exposure) continue;
    remaining.push(exposure);
    const limit = policy.limits.get(cause);
    if (exposure.gross > (limit?.gross ?? 0n)) violations.push({ cause, code: "gross_limit" });
    if (exposure.entries > (limit?.entries ?? 0)) violations.push({ cause, code: "count_limit" });
  }
  return {
    status: violations.length ? "FAIL" : applied.size ? "PASS_WITH_EXCEPTIONS" : "PASS",
    ledger,
    applied: [...applied],
    remaining,
    violations,
  };
}
