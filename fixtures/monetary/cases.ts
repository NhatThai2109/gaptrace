type Entry = {
  key: string;
  cause: "matched" | "changed" | "factor" | "sign" | "rounding";
  delta: bigint;
};

type MonetaryCase = {
  name: string;
  a: string[][];
  b: string[][];
  tolerance: string;
  expected: Entry[];
  ratio?: { numerator: bigint; denominator: bigint };
};

// Each block exercises one reduced B/A ratio under all six scenarios.
const ratios = [
  [3n, 1n],
  [1n, 3n],
  [7n, 4n],
  [4n, 7n],
  [11n, 10n],
] as const;

// Replay with monetaryCases(61010, 120). Amounts and tolerance use whole units.
export function monetaryCases(seed: number, count: number): MonetaryCase[] {
  let state = seed;
  function draw() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }

  const cases: MonetaryCase[] = [];
  for (let i = 0; i < count; i++) {
    const [numerator, denominator] = ratios[Math.floor(i / 6) % ratios.length] ?? ratios[0];
    const n = BigInt(2 + (draw() % 10000));
    const plans: { entry: Entry; a: string[]; b: string[] }[] = [];
    function pair(key: string, a: bigint, b: bigint, cause: Entry["cause"]) {
      plans.push({ entry: { key, cause, delta: b - a }, a: [key, String(a)], b: [key, String(b)] });
    }

    let name: string;
    let tolerance = 0n;
    let ratio: MonetaryCase["ratio"];
    const a = n * denominator;
    const b = n * numerator;
    pair("equal", n, n, "matched");
    switch (i % 6) {
      case 0:
      case 1:
        name = "factor";
        ratio = { numerator, denominator };
        pair("first", a, b, "factor");
        pair("credit", -a, -b, "factor");
        pair("double", 2n * a, 2n * b, "factor");
        if (i % 6 === 0) {
          pair("from-zero", 0n, n, "changed");
          pair("to-zero", -n, 0n, "changed");
        } else {
          name = "precedence";
          tolerance = 6n * n;
          pair("opposite", n, -n, "sign");
          pair("from-zero", 0n, n, "rounding");
        }
        break;
      case 2: {
        name = "near miss";
        // Three exact pairs and one unit of disagreement beyond safe integer precision.
        const large = 10_000_000_000_000_000n + n;
        pair("first", a, b, "changed");
        pair("credit", -a, -b, "changed");
        pair("double", 2n * a, 2n * b, "changed");
        pair("off-by-one", large * denominator, large * numerator + 1n, "changed");
        break;
      }
      case 3:
        name = "sparse";
        pair("first", a, b, "changed");
        pair("credit", -2n * a, -2n * b, "changed");
        pair("zero", 0n, 0n, "matched");
        break;
      case 4:
        name = "constant magnitude";
        pair("first", a, b, "changed");
        pair("credit", -a, -b, "changed");
        pair("third", a, b, "changed");
        break;
      default:
        name = "rounding";
        tolerance = n;
        pair("inside", -a, -a - 1n, "rounding");
        pair("boundary", a, a + n, "rounding");
        pair("outside", a, a + n + 1n, "changed");
    }

    function shuffle() {
      return plans
        .map((plan) => ({ plan, rank: draw() }))
        .sort((x, y) => x.rank - y.rank)
        .map(({ plan }) => plan);
    }
    const first = shuffle();
    cases.push({
      name,
      a: first.map((plan) => plan.a),
      b: shuffle().map((plan) => plan.b),
      tolerance: String(tolerance),
      expected: first.map((plan) => plan.entry),
      ...(ratio && { ratio }),
    });
  }
  return cases;
}
