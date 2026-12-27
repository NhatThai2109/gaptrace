type Separator = "dot" | "comma";

export interface AmountFormat {
  readonly decimal: Separator;
  readonly group: Separator | "none";
}

export type AmountCellError = "blank" | "syntax" | "integer_too_long" | "precision";
export type AmountResult =
  | { ok: true; units: bigint }
  | { ok: false; code: AmountCellError | "invalid_format" | "invalid_scale" };

export const MAX_SCALE = 12;

export function validScale(scale: number): boolean {
  return Number.isInteger(scale) && scale >= 0 && scale <= MAX_SCALE;
}

export function validFormat(format: AmountFormat): boolean {
  return (
    typeof format === "object" &&
    format !== null &&
    (format.decimal === "dot" || format.decimal === "comma") &&
    (format.group === "none" || format.group === "dot" || format.group === "comma") &&
    format.decimal !== format.group
  );
}

export interface AmountDigits {
  digits: string;
  precision: number;
}

const digitsOnly = /^[0-9]+$/;
const grouped = {
  dot: /^[0-9]{1,3}(?:\.[0-9]{3})+$/,
  comma: /^[0-9]{1,3}(?:,[0-9]{3})+$/,
};
const separator = { dot: ".", comma: "," } as const;

// Keep the observed precision until both columns agree on a scale.
export function readAmount(raw: string, format: AmountFormat): AmountDigits | AmountCellError {
  if (typeof raw !== "string") return "syntax";
  let start = 0;
  let end = raw.length;
  while (raw[start] === " " || raw[start] === "\t") start++;
  while (end > start && (raw[end - 1] === " " || raw[end - 1] === "\t")) end--;
  if (start === end) return "blank";

  const negative = raw[start] === "-";
  if (negative) start++;
  const point = raw.indexOf(separator[format.decimal], start);
  const fraction = point < 0 ? "" : raw.slice(point + 1, end);
  if (point >= 0 && !digitsOnly.test(fraction)) return "syntax";

  let integer = raw.slice(start, point < 0 ? end : point);
  if (!digitsOnly.test(integer)) {
    if (format.group === "none" || !grouped[format.group].test(integer)) return "syntax";
    // A 38-digit integer can have at most 12 grouping marks.
    if (integer.length > 50) return "integer_too_long";
    integer = integer.replaceAll(separator[format.group], "");
  }
  if (integer.length > 38) return "integer_too_long";
  if (fraction.length > MAX_SCALE) return "precision";
  return { digits: (negative ? "-" : "") + integer + fraction, precision: fraction.length };
}

export function toUnits(amount: AmountDigits, scale: number): bigint {
  return BigInt(amount.digits + "0".repeat(scale - amount.precision));
}

export function parseAmount(raw: string, format: AmountFormat, scale: number): AmountResult {
  if (!validScale(scale)) return { ok: false, code: "invalid_scale" };
  if (!validFormat(format)) return { ok: false, code: "invalid_format" };
  const amount = readAmount(raw, format);
  if (typeof amount === "string") return { ok: false, code: amount };
  if (amount.precision > scale) return { ok: false, code: "precision" };
  return { ok: true, units: toUnits(amount, scale) };
}
