type Entry = {
  key: string;
  cause: "matched" | "date_cutoff" | "category_filter" | "only_a" | "only_b" | "unexplained";
  delta: bigint;
};

type Period = { start: string; end: string };
type ContextCase = {
  name: string;
  a: string;
  b: string;
  field: "date" | "category";
  windows?: { a: Period; b: Period };
  expected: Entry[];
  gross: bigint;
  explained: bigint;
};

function csv(rows: string[]) {
  return ["id,amount,context", ...rows, ""].join("\n");
}

// Replay all seven plans with the same amounts in each block. Units have scale zero.
export function contextCases(): ContextCase[] {
  let state = 61011;
  function draw() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }

  const cases: ContextCase[] = [];
  for (let block = 1; block <= 8; block++) {
    const n = BigInt(1 + (draw() % 10000));
    const m = block % 2 === 0 ? n : 2n * n;
    const matched = { key: "shared", cause: "matched", delta: 0n } as const;
    const day = `2026-11-0${block}`;
    const offset = `+0${block}:00`;

    // The first edge is A's inclusive start. B alone includes A's exclusive end.
    // One late arrival inside both periods invalidates the entire cutoff claim.
    for (const late of [false, true]) {
      const a = { start: `${day}T00:00:00${offset}`, end: `2026-12-01T00:00:00${offset}` };
      const b = { start: `${day}T00:00:00Z`, end: "2026-12-01T00:00:00Z" };
      const shared = `shared,${-n},${day}T00:00:00Z`;
      const gross = n + m + (late ? n : 0n);
      const right = [shared, `last,${m},${a.end}`];
      const expected: Entry[] = [
        { key: "first", cause: late ? "only_a" : "date_cutoff", delta: -n },
        matched,
        { key: "last", cause: late ? "only_b" : "date_cutoff", delta: m },
      ];
      if (late) {
        right.push(`late,${-n},${day}T12:00:00Z`);
        expected.push({ key: "late", cause: "only_b", delta: -n });
      }
      cases.push({
        name: `cutoff ${late ? "late arrival" : "edges"} ${block}`,
        field: "date",
        windows: { a, b },
        a: csv([`first,${n},${a.start}`, shared]),
        b: csv(right),
        expected,
        gross,
        explained: late ? 0n : gross,
      });
    }

    // A blank fourth category vetoes the three otherwise sufficient C keys.
    for (const plan of ["absent", "sparse", "blank"]) {
      const left = block % 2 === 0;
      const shared = `shared,${m},D`;
      const rows = [shared, `one,${n},C`, `two,${-m},C`];
      const cause = plan === "absent" ? "category_filter" : left ? "only_a" : "only_b";
      const expected: Entry[] = [
        matched,
        { key: "one", cause, delta: left ? -n : n },
        { key: "two", cause, delta: left ? m : -m },
      ];
      let gross = n + m;
      if (plan !== "sparse") {
        rows.push(`three,${n},C`);
        expected.push({ key: "three", cause, delta: left ? -n : n });
        gross += n;
      }
      if (plan === "blank") {
        rows.push(`blank,${m},`);
        expected.push({ key: "blank", cause, delta: left ? -m : m });
        gross += m;
      }
      cases.push({
        name: `category ${plan} ${block}`,
        field: "category",
        a: csv(left ? rows : [shared]),
        b: csv(left ? [shared] : rows),
        expected,
        gross,
        explained: plan === "absent" ? gross : 0n,
      });
    }

    // Equal wall times at +07:00 and Z are seven hours apart. One +06:00
    // exception leaves all three metadata changes unresolved, even at zero gross.
    for (const mixed of [false, true]) {
      const a: string[] = [];
      const b: string[] = [];
      const expected: Entry[] = [];
      for (const [i, amount] of [n, -m, 0n].entries()) {
        const key = `shift${i}`;
        const row = `${key},${amount},${day}T0${i}:00:00`;
        a.push(row + (mixed && i === block % 3 ? "+06:00" : "+07:00"));
        b.unshift(row + "Z");
        expected.push({ key, cause: mixed ? "unexplained" : "date_cutoff", delta: 0n });
      }
      cases.push({
        name: `shift ${mixed ? "mixed" : "uniform"} ${block}`,
        field: "date",
        a: csv(a),
        b: csv(b),
        expected,
        gross: 0n,
        explained: 0n,
      });
    }
  }
  return cases;
}
