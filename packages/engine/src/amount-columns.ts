import {
  type AmountCellError,
  type AmountDigits,
  type AmountFormat,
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
  // Different readings of zero can change the scale without changing any amount.
  alternative?: { format: AmountFormat; precision: number };
}

function scan(rows: readonly string[], format: AmountFormat): Candidate {
  let precision = 0;
  // Array.from visits sparse positions too. A missing cell is an error, never an omission.
  const cells = Array.from(rows, (raw) => {
    const cell = readAmount(raw, format);
    if (typeof cell !== "string") precision = Math.max(precision, cell.precision);
    return cell;
  });
  return { format: { decimal: format.decimal, group: format.group }, precision, cells };
}

// Group-enabled formats also admit plain digits. Prefer no grouping when unused.
function detect(rows: readonly string[], side: Side): Candidate | AmountIssue[] {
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
      continue;
    }
    if (typeof first === "string" || typeof second === "string") {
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
  if (!sameValues) {
    issues.push({ side, code: "ambiguous_format", choices: [dot.format, comma.format] });
    return issues;
  }
  const [preferred, other] =
    hasComma && !hasDot ? ([comma, dot] as const) : ([dot, comma] as const);
  if (preferred.precision !== other.precision) {
    preferred.alternative = { format: other.format, precision: other.precision };
  }
  return preferred;
}

function inspect(
  rows: readonly string[],
  side: Side,
  format?: AmountFormat,
): Candidate | AmountIssue[] {
  if (format !== undefined && !validFormat(format)) return [{ side, code: "invalid_format" }];
  if (rows.length === 0) return [{ side, code: "empty_column" }];
  return format ? scan(rows, format) : detect(rows, side);
}

// An undecided column cannot force its own scale or resolve another undecided column.
function minimumScale(candidate: Candidate | AmountIssue[]): number {
  if (Array.isArray(candidate)) return 0;
  return Math.min(candidate.precision, candidate.alternative?.precision ?? candidate.precision);
}

interface PreparedColumn {
  format: AmountFormat;
  cells: AmountDigits[];
}

function prepare(
  candidate: Candidate | AmountIssue[],
  side: Side,
  scale: number,
): PreparedColumn | AmountIssue[] {
  if (Array.isArray(candidate)) return candidate;
  const issues: AmountIssue[] = [];
  const { format, alternative } = candidate;
  const ambiguous = alternative && scale < Math.max(candidate.precision, alternative.precision);
  const cells: AmountDigits[] = [];
  for (const [i, cell] of candidate.cells.entries()) {
    if (typeof cell === "string") issues.push({ side, row: i + 1, code: cell });
    else if (!ambiguous && cell.precision > scale)
      issues.push({ side, row: i + 1, code: "precision" });
    else cells.push(cell);
  }
  if (ambiguous)
    issues.push({ side, code: "ambiguous_format", choices: [format, alternative.format] });
  return issues.length ? issues : { format, cells };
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
  const profileA = inspect(a, "a", options.a);
  const profileB = inspect(b, "b", options.b);
  const shared = scale ?? Math.max(minimumScale(profileA), minimumScale(profileB));
  const left = prepare(profileA, "a", shared);
  const right = prepare(profileB, "b", shared);
  if (Array.isArray(left) || Array.isArray(right)) {
    const issues = Array.isArray(left) ? left : [];
    return { status: "INCONCLUSIVE", issues: Array.isArray(right) ? issues.concat(right) : issues };
  }
  const first = total(left, shared);
  const second = total(right, shared);
  return { status: "READY", scale: shared, a: first, b: second, gap: second.sum - first.sum };
}
