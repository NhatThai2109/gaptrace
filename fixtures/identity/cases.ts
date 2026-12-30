type Entry = {
  a: number[];
  b: number[];
  cause: "matched" | "duplicate" | "only_a" | "only_b" | "unexplained";
  delta: bigint;
};

function row(id: string, amount: bigint, note = "") {
  return [id, amount.toString(), note];
}

function plan(cause: Entry["cause"], delta: bigint, a?: string[], b?: string[]) {
  const entry: Entry = { a: [], b: [], cause, delta };
  return { a, b, entry };
}

// Replay with identityCases(61008, 100). Only id and amount are mapped.
export function* identityCases(seed: number, count: number) {
  let state = seed;
  function draw() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }

  for (let i = 0; i < count; i++) {
    const n = BigInt(1 + (draw() % 10000));
    const amount = [n, -n, 0n][i % 3] ?? 0n;
    const copy = row("copy", amount, "original");
    const peer = row("copy", amount, "peer");
    const plans = [
      plan("matched", 0n, row("credit", -n), row("credit", -n)),
      plan("matched", 0n, row("zero", 0n), row("zero", 0n)),
      plan("matched", 0n, copy, peer),
    ];

    if (i % 4 === 0) {
      // Balanced identical copies leave no surplus.
      plans.push(plan("matched", 0n, copy, peer));
    } else {
      plans.push(
        plan("duplicate", -amount, copy),
        plan("only_b", n + 1n, undefined, row("copy", n + 1n)),
        plan("only_a", -n, row("07", n)),
        plan("only_b", n, undefined, row("7", n)),
        // The earlier complete tuple pairs even if it occurs later in B.
        plan("matched", 0n, row("note", amount, "a"), row("note", amount, "a")),
        plan("unexplained", amount, undefined, row("note", amount, "z")),
      );
      if (i % 2 === 1) plans.push(plan("duplicate", -amount, copy));
    }

    function rows(side: "a" | "b") {
      // Reusing a row object declares identical copies. Give each successive
      // logical row its preassigned role in plan order, paired copies first.
      const ties = new Map<string[], number[][]>();
      const records = plans.flatMap((p) => {
        const cells = p[side];
        if (!cells) return [];
        const slots = ties.get(cells) ?? [];
        slots.push(p.entry[side]);
        ties.set(cells, slots);
        return [{ cells, slots, rank: draw() }];
      });
      return records
        .sort((left, right) => left.rank - right.rank)
        .map(({ cells, slots }, index) => {
          slots.shift()?.push(index + 1);
          return [...cells];
        });
    }

    const a = rows("a");
    const b = rows("b");
    const first = (refs: number[]) => refs[0] ?? Number.MAX_SAFE_INTEGER;
    const entries = plans
      .map((p) => p.entry)
      .sort((left, right) => first(left.a) - first(right.a) || first(left.b) - first(right.b));
    yield { a, b, entries };
  }
}
