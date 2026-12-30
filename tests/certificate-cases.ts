import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { buildLedger, prepareTables, type AmountFormat, type Delimiter } from "@gaptrace/engine";
import { renderCertificate } from "@gaptrace/reports";
import { readInput } from "../apps/shared/input.js";
import type { Certificate } from "../apps/web/src/certificate-json.js";

export const digest = (text: string) => createHash("sha256").update(text).digest("hex");

// Test vectors only. Each seed is replayable without generating earlier cases.
function stream(seed: number) {
  let state = seed;
  return (limit: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * limit);
  };
}

type Row = [id: string, part: string, units: bigint];
function money(units: bigint, scale: number, format: AmountFormat) {
  const digits = String(units < 0n ? -units : units).padStart(scale + 1, "0");
  const whole = digits.slice(0, digits.length - scale);
  const grouped =
    format.group === "none"
      ? whole
      : whole.replace(/\B(?=(\d{3})+(?!\d))/g, format.group === "dot" ? "." : ",");
  const fraction = scale ? (format.decimal === "dot" ? "." : ",") + digits.slice(-scale) : "";
  return (units < 0n ? "-" : "") + grouped + fraction;
}

function encode(rows: Row[], scale: number, composite: boolean, draw: ReturnType<typeof stream>) {
  const delimiter: Delimiter = draw(2) ? "comma" : "tab";
  const separator = delimiter === "comma" ? "," : "\t";
  const decimal = draw(2) ? "comma" : "dot";
  const format: AmountFormat = {
    decimal,
    group: draw(2) ? (decimal === "dot" ? "comma" : "dot") : "none",
  };
  const eol = draw(2) ? "\r\n" : "\n";
  const reverse = draw(2) === 1;
  const fields = (values: string[]) => (reverse ? values.toReversed() : values).join(separator);
  const position = (n: number) => (reverse ? 5 - n : n);
  const text = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const header = (draw(2) ? "\uFEFF" : "") + fields(["id", "part", "amount", "note"]) + eol;
  const footer = draw(2) ? eol : "";
  function csv(transfer = 0n, balance = false) {
    return (
      header +
      rows
        .map(([id, part, units], i) => {
          const amount =
            i === 0 && !transfer
              ? "-0"
              : money(
                  i === 0 ? transfer : balance && i === 1 ? units - transfer : units,
                  scale,
                  format,
                );
          return fields([
            text(id),
            text(part),
            text(amount),
            text(i === 0 ? 'Đối\tsoát, "A"\nB' : ""),
          ]);
        })
        .join(eol) +
      footer
    );
  }
  const raw = csv();
  const source = readInput(Buffer.from(raw), delimiter);
  assert.equal(source.status, "READY");
  return {
    raw,
    changed: csv(1n),
    transfer: (units: bigint) => csv(units, true),
    table: source.table,
    format,
    mapping: { keys: composite ? [position(1), position(2)] : [position(1)], measure: position(3) },
  };
}

export interface Submission {
  certificate: string;
  a: string;
  b: string;
  contract?: string;
  expected?: string;
}

export function generate(seed: number) {
  const draw = stream(seed);
  const scale = seed % 13;
  const composite = draw(2) === 1;
  const grain: "posting" | "aggregate" = draw(2) ? "posting" : "aggregate";
  const amount = () => BigInt(draw(2_000_001) - 1_000_000);
  // Fix a zero and a second distinct key so changing a reverse assignment
  // stays in range, and changes to a source amount can be isolated.
  const large = 10n ** BigInt(37 + scale) + BigInt(seed);
  const shift = amount() || 1n;
  const a: Row[] = [
    ["ø", "0", 0n],
    ["large", "1", large],
  ];
  const b: Row[] = [
    ["ø", "0", 0n],
    ["large", "1", large + shift],
  ];
  const keys = ["é", "e\u0301", " k", "K", "a|b", "a", "001", "1", "東京", "🧾"];
  const n = 2 + draw(9);
  for (let i = 0; i < n; i++) {
    const id = keys[draw(keys.length)];
    assert.ok(id);
    const part = draw(2) ? "b|c" : "c";
    const value = amount();
    const row: Row = [id, part, value];
    const mode = draw(6);
    if (mode !== 0) a.push(row);
    if (mode !== 1) b.push([id, part, mode === 2 ? -value : mode === 3 ? amount() : value]);
    if (mode === 4) b.push(row);
  }
  const left = encode(a, scale, composite, draw);
  const right = encode(b, scale, composite, draw);
  const input = prepareTables(
    left.table,
    right.table,
    { a: left.mapping, b: right.mapping },
    { a: left.format, b: right.format, scale },
  );
  assert.equal(input.status, "READY");
  assert.deepEqual(
    input.a.rows.map((row) => row.units),
    a.map((row) => row[2]),
  );
  assert.deepEqual(
    input.b.rows.map((row) => row.units),
    b.map((row) => row[2]),
  );
  const ledger = buildLedger(input, {
    grain,
    normalize: { trim: true, nfc: true, asciiCase: true, leadingZeros: true },
  });
  assert.equal(ledger.status, "READY");
  const contract = `limit: 10\ncase: ${seed}\n`;
  const hashes = { a: digest(left.raw), b: digest(right.raw) };
  const original = renderCertificate(input, ledger, {
    ...hashes,
    contract: digest(contract),
    mode: "file",
  });
  const base = { certificate: original, a: left.raw, b: right.raw, contract };
  const expected = digest(original);
  const side = seed % 2 === 0 ? "a" : "b";
  function edit(mutate: (doc: Certificate) => void) {
    const doc: Certificate = JSON.parse(original);
    mutate(doc);
    const result = `${JSON.stringify(doc)}\n`;
    assert.notEqual(result, original);
    return result;
  }
  const assignment = edit((doc) => {
    assert.ok(doc.entries.length >= 2 && doc[side].assignment[0] === 1);
    doc[side].assignment[0] = 2;
  });
  // Interchange two unequal deltas. Gap, gross and every assignment survive.
  const delta = edit((doc) => {
    const [zero, other] = doc.entries;
    assert.ok(zero && other && zero.delta === "0" && other.delta === String(shift));
    zero.delta = String(shift);
    other.delta = "0";
  });
  const total = edit((doc) => {
    doc.gross = String(BigInt(doc.gross) + 1n);
  });
  function replaceInput(changed: string) {
    const certificate = edit((doc) => {
      doc[side].hash = digest(changed);
    });
    return { ...base, [side]: changed, certificate };
  }
  // The same interchange made in source rows also preserves both side sums.
  const transfer = side === "a" ? left.transfer(-shift) : right.transfer(shift);
  const source = base[side].replace("note", "Note");
  assert.notEqual(source, base[side]);
  const adhoc = renderCertificate(input, ledger, {
    ...hashes,
    contract: digest("{}"),
    mode: "adhoc",
  });
  const cases = {
    anchored: { ...base, expected },
    unanchored: base,
    adhoc: { certificate: adhoc, a: base.a, b: base.b },
    whitespace: { ...base, certificate: `${original} ` },
    anchor: { ...base, certificate: `${original} `, expected },
    input: { ...base, [side]: source },
    contract: { ...base, contract: contract.replace("10", "11") },
    assignment: { ...base, certificate: assignment },
    delta: { ...base, certificate: delta },
    amount: replaceInput(side === "a" ? left.changed : right.changed),
    transfer: replaceInput(transfer),
    total: { ...base, certificate: total },
  } satisfies Record<string, Submission>;
  return { cases, grain, composite, scale, mixed: left.table.delimiter !== right.table.delimiter };
}
