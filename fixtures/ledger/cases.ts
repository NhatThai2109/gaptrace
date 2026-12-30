type Entry = {
  a: number[];
  b: number[];
  delta: bigint;
  cause: "matched" | "changed" | "only_a" | "only_b" | "unexplained";
};

function plan(
  cause: Entry["cause"],
  delta: bigint,
  key: [string, string],
  a: bigint[],
  b: bigint[],
) {
  const entry: Entry = { a: [], b: [], delta, cause };
  return { entry, key, a, b };
}

export function* ledgerCases(seed: number, count: number) {
  let state = seed;
  function draw() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }

  for (let i = 0; i < count; i++) {
    const offset = i % 2 === 1;
    const n = BigInt(1 + (draw() % 10000));
    const large = 10n ** 37n + n;
    const same = offset ? 0n : n;
    const change = offset ? -1n : n;
    const credit = offset ? -n : 0n;
    const residual = offset ? 1n : 0n;

    // In every second case the changed pair and unresolved group cancel,
    // as do the two distinct keys that look identical when joined with "|".
    const plans = [
      plan("matched", 0n, ["é", offset ? "x" : "y"], [same], [same]),
      plan("changed", change, ["e\u0301", "x"], [large], [large + change]),
      plan("only_a", n, ["a|b", "c"], [-n], []),
      plan("only_b", credit, ["a", offset ? "b|c" : "b|d"], [], [credit]),
      plan("unexplained", residual, ["group", "x"], [2n, 5n], [1n, 6n + residual]),
    ];

    function rows(side: "a" | "b") {
      return plans
        .flatMap((p) =>
          p[side].map((amount) => ({
            rank: draw(),
            refs: p.entry[side],
            cells: [...p.key, amount.toString()],
          })),
        )
        .sort((left, right) => left.rank - right.rank)
        .map(({ refs, cells }, index) => {
          refs.push(index + 1);
          return cells;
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
