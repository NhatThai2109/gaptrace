import {
  type AmountCellError,
  type AmountDigits,
  type AmountFormat,
  MAX_SCALE,
  readAmount,
  toUnits,
  validFormat,
  validScale,
} from "./amount.js";

type Side = "a" | "b";

export interface AmountColumnOptions {
  readonly a?: AmountFormat;
  readonly b?: AmountFormat;
  readonly scale?: number;
}

export type AmountIssue =
  | { code: "invalid_scale" }
  | { side: Side; code: "invalid_format" | "empty_column" }
  | { side: Side; row: number; code: AmountCellError }
  | { side: Side; code: "mixed_format"; rows: number[] }
  | { side: Side; code: "ambiguous_format"; choices: AmountFormat[] };

export interface AmountColumn {
  format: AmountFormat;
  units: bigint[];
  sum: bigint;
}

export type AmountColumnsResult =
  | { status: "READY"; scale: number; a: AmountColumn; b: AmountColumn; gap: bigint }
  | { status: "INCONCLUSIVE"; issues: AmountIssue[] };

interface Candidate {
  format: AmountFormat;
  precision: number;
  cells: (AmountDigits | AmountCellError)[];
}

function scan(rows: readonly string[], format: AmountFormat): Candidate {
  let precision = 0;
  const cells = rows.map((raw) => {
    const cell = readAmount(raw, format);
    if (typeof cell !== "string") precision = Math.max(precision, cell.precision);
    return cell;
  });
  return { format, precision, cells };
}

// Group-enabled formats also admit plain digits. Prefer no grouping when unused.
function detect(
  rows: readonly string[],
  side: Side,
  scale: number | undefined,
): Candidate | AmountIssue[] {
  const dot = scan(rows, { decimal: "dot", group: "comma" });
  const comma = scan(rows, { decimal: "comma", group: "dot" });
  const issues: AmountIssue[] = [];
  const restricted: number[] = [];
  let dotOnly = false;
  let commaOnly = false;
  let sameValues = true;
  let hasDot = false;
  let hasComma = false;
  for (const [i, first] of dot.cells.entries()) {
    const second = comma.cells[i];
    if (typeof first === "string" && typeof second === "string") {
      issues.push({ side, row: i + 1, code: first === "syntax" ? second : first });
    } else if (typeof first === "string" || typeof second === "string") {
      restricted.push(i + 1);
      if (typeof first === "string") commaOnly = true;
      else dotOnly = true;
    } else if (second && first.precision !== second.precision && /[1-9]/.test(first.digits)) {
      // Both readings remove the same separators. Only zero survives a decimal shift.
      sameValues = false;
    }
    hasDot ||= rows[i]?.includes(".") ?? false;
    hasComma ||= rows[i]?.includes(",") ?? false;
  }
  if (!hasComma) dot.format = { decimal: "dot", group: "none" };
  if (!hasDot) comma.format = { decimal: "comma", group: "none" };
  if (dotOnly && commaOnly) {
    issues.push({ side, code: "mixed_format", rows: restricted });
    return issues;
  }
  if (dotOnly) return dot;
  if (commaOnly) return comma;
  const sameScale =
    dot.precision === comma.precision ||
    (scale !== undefined && scale >= Math.max(dot.precision, comma.precision));
  if (sameValues && sameScale) return hasComma && !hasDot ? comma : dot;
  issues.push({ side, code: "ambiguous_format", choices: [dot.format, comma.format] });
  return issues;
}

interface PreparedColumn {
  format: AmountFormat;
  precision: number;
  cells: AmountDigits[];
}

function prepare(
  rows: readonly string[],
  side: Side,
  format: AmountFormat | undefined,
  scale: number | undefined,
): PreparedColumn | AmountIssue[] {
  if (format !== undefined && !validFormat(format)) return [{ side, code: "invalid_format" }];
  if (rows.length === 0) return [{ side, code: "empty_column" }];
  const candidate = format ? scan(rows, format) : detect(rows, side, scale);
  if (Array.isArray(candidate)) return candidate;

  const issues: AmountIssue[] = [];
  const cells: AmountDigits[] = [];
  for (const [i, cell] of candidate.cells.entries()) {
    if (typeof cell === "string") issues.push({ side, row: i + 1, code: cell });
    else if (cell.precision > (scale ?? MAX_SCALE))
      issues.push({ side, row: i + 1, code: "precision" });
    else cells.push(cell);
  }
  return issues.length
    ? issues
    : { format: candidate.format, precision: candidate.precision, cells };
}

function total(column: PreparedColumn, scale: number): AmountColumn {
  const units = column.cells.map((cell) => toUnits(cell, scale));
  const sum = units.reduce((acc, value) => acc + value, 0n);
  return { format: column.format, units, sum };
}

export function parseAmountColumns(
  a: readonly string[],
  b: readonly string[],
  options: AmountColumnOptions = {},
): AmountColumnsResult {
  const { scale } = options;
  if (scale !== undefined && !validScale(scale)) {
    return { status: "INCONCLUSIVE", issues: [{ code: "invalid_scale" }] };
  }
  const left = prepare(a, "a", options.a, scale);
  const right = prepare(b, "b", options.b, scale);
  if (Array.isArray(left) || Array.isArray(right)) {
    const issues = Array.isArray(left) ? left : [];
    return { status: "INCONCLUSIVE", issues: Array.isArray(right) ? issues.concat(right) : issues };
  }
  const shared = scale ?? Math.max(left.precision, right.precision);
  const first = total(left, shared);
  const second = total(right, shared);
  return { status: "READY", scale: shared, a: first, b: second, gap: second.sum - first.sum };
}
