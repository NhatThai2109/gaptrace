export interface ReportingWindow {
  readonly start: string;
  readonly end: string;
}

/** Supplying both windows confirms they apply to the same mapped event time. */
export type ReportingWindows = Readonly<Record<"a" | "b", ReportingWindow>>;
export type Period = { start: bigint; end: bigint };
export type Periods = Record<"a" | "b", Period>;

const timestamp = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.(\d{1,9}))?(Z|[+-]\d\d:\d\d)$/;
const monthStarts = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];

// Gregorian day number from 0001-01-01. No machine clock, local timezone,
// calendar rollover or truncation to JavaScript Date's millisecond precision.
export function instant(value: unknown): bigint | undefined {
  if (typeof value !== "string" || value.length > 35) return;
  const m = timestamp.exec(value);
  if (!m) return;
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const zone = m[8] as string;
  if (!year || !month || month > 12 || !day || hour > 23 || minute > 59 || second > 59) return;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 1 : 0;
  const before = (monthStarts[month - 1] as number) + (month > 2 ? leap : 0);
  const after = (monthStarts[month] as number) + (month >= 2 ? leap : 0);
  if (day > after - before) return;
  let offset = 0;
  if (zone !== "Z") {
    const h = Number(zone.slice(1, 3));
    const min = Number(zone.slice(4));
    if (zone === "-00:00" || min > 59 || h * 60 + min > 14 * 60) return;
    offset = (zone[0] === "+" ? 1 : -1) * (h * 60 + min);
  }
  const y = year - 1;
  const days =
    y * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + before + day - 1;
  const seconds = ((days * 24 + hour) * 60 + minute - offset) * 60 + second;
  return BigInt(seconds) * 1_000_000_000n + BigInt((m[7] ?? "").padEnd(9, "0"));
}

function pair(value: unknown, x: string, y: string): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 2 &&
    Object.hasOwn(value, x) &&
    Object.hasOwn(value, y)
  );
}
function period(value: unknown): Period | undefined {
  if (!pair(value, "start", "end")) return;
  const start = instant(value.start);
  const end = instant(value.end);
  if (start !== undefined && end !== undefined && start < end) return { start, end };
  return undefined;
}
export function readPeriods(value: unknown): Periods | undefined {
  if (!pair(value, "a", "b")) return;
  const a = period(value.a);
  const b = period(value.b);
  if (a && b) return { a, b };
  return undefined;
}
