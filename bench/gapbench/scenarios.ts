// Synthetic source-row truth. No joins, inference passes or access to predictions.
export type Label =
  | "matched"
  | "duplicate"
  | "key_format"
  | "category_filter"
  | "date_cutoff"
  | "factor"
  | "sign"
  | "rounding"
  | "changed"
  | "only_a"
  | "only_b"
  | "unexplained";

export type Row = {
  id: string;
  cents: bigint;
  date: string;
  category: string;
  truth: Label;
};

type Period = { start: string; end: string };
export type Scenario = {
  name: string;
  family: "clean" | "single" | "mixed" | "negative";
  a: Row[];
  b: Row[];
  windows?: { a: Period; b: Period };
};

type Posting = Omit<Row, "truth">;
type Side = "a" | "b";
type Book = {
  pair: (source: Posting, truth: Label, edit?: Partial<Posting>) => void;
  single: (side: Side, source: Posting, truth: Label) => void;
  surplus: (side: Side, source: Posting, truth: "duplicate" | "only_b") => void;
};

const instant = (day: number, hour = 0) =>
  `2031-04-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00Z`;

function repeat(count: number, plant: (index: number) => void) {
  for (let i = 0; i < count; i++) plant(i);
}

export function scenarios(seed: number): Scenario[] {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError("Expected a uint32 seed");
  }
  let state = seed;
  function draw(limit: number) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 0x100000000) * limit);
  }

  // Shuffle blocks independently on each side. An identical extra posting stays
  // behind its original so that physical row references have stable meanings.
  function shuffle(blocks: Row[][]) {
    for (let i = blocks.length - 1; i > 0; i--) {
      const j = draw(i + 1);
      const left = blocks[i];
      const right = blocks[j];
      if (!left || !right) throw new RangeError("Missing shuffle block");
      blocks[i] = right;
      blocks[j] = left;
    }
    return blocks.flat();
  }

  const direction = () => (draw(2) ? 1n : -1n);
  const amount = () => direction() * BigInt(150 + draw(90000));
  const support = () => 3 + draw(5);
  const category = "counter";
  const result: Scenario[] = [];
  let serial = 0;
  function posting(cents = amount(), fields: Partial<Omit<Posting, "cents">> = {}): Posting {
    return {
      id: `lot-${draw(65536).toString(16)}-${++serial}`,
      cents,
      date: instant(10 + draw(6), draw(24)),
      category,
      ...fields,
    };
  }

  const windows = () => ({
    a: { start: instant(5), end: instant(18) },
    b: { start: instant(8), end: instant(21) },
  });

  function add(
    name: string,
    family: Scenario["family"],
    plant: (book: Book) => void,
    periods?: Scenario["windows"],
  ) {
    const blocks: Record<Side, Row[][]> = { a: [], b: [] };
    const single: Book["single"] = (side, source, truth) =>
      blocks[side].push([{ ...source, truth }]);
    const pair: Book["pair"] = (source, truth, edit = {}) => {
      single("a", source, truth);
      single("b", { ...source, ...edit }, truth);
    };
    const surplus: Book["surplus"] = (side, source, truth) => {
      const first = { ...source, truth: "matched" as const };
      blocks[side].push([first, { ...source, truth }]);
      single(side === "a" ? "b" : "a", source, "matched");
    };
    repeat(1 + draw(5), () => pair(posting(), "matched"));
    plant({ pair, single, surplus });
    const scenario: Scenario = { name, family, a: shuffle(blocks.a), b: shuffle(blocks.b) };
    if (periods) scenario.windows = periods;
    result.push(scenario);
  }

  function convert({ pair }: Book, count: number) {
    const base = amount();
    repeat(count, (i) => {
      const cents = direction() * (base + BigInt(i));
      pair(posting(cents), "factor", { cents: cents * 100n });
    });
  }

  function exclude({ single }: Book, count: number) {
    repeat(count, () => single("a", posting(amount(), { category: "mail" }), "category_filter"));
  }

  function edges({ single }: Book) {
    single("a", posting(amount(), { date: instant(5) }), "date_cutoff");
    single("b", posting(amount(), { date: instant(18) }), "date_cutoff");
  }

  add("shuffled-balances", "clean", ({ pair }) => {
    const cents = amount();
    pair(posting(cents), "matched");
    pair(posting(-cents), "matched");
    pair(posting(0n), "matched");
  });
  add("recurring-lines", "clean", ({ pair }) => {
    const line = posting();
    pair(line, "matched");
    pair(line, "matched");
    pair({ ...line, cents: -line.cents }, "matched");
  });
  add("similar-identifiers", "clean", ({ pair }) => {
    const code = 20000 + draw(70000);
    pair(posting(0n, { id: `k0${code}` }), "matched");
    pair(posting(0n, { id: `k${code}` }), "matched");
  });

  add("replayed-postings", "single", ({ surplus }) => {
    surplus("a", posting(0n), "duplicate");
    surplus("b", posting(), "duplicate");
  });
  add("spelling", "single", ({ pair }) => {
    const line = posting();
    pair(line, "key_format", { id: `  ${line.id.toUpperCase()} ` });
    const code = String(30000 + draw(60000));
    pair(posting(0n, { id: code }), "key_format", { id: `000${code}` });
    pair(posting(amount(), { id: `café-${code}` }), "key_format", { id: `cafe\u0301-${code}` });
  });
  add("channel-excluded", "single", (book) => exclude(book, support()));
  add("period-edges", "single", edges, windows());
  add("clock-offset", "single", ({ pair }) => {
    const hours = 1 + draw(5);
    repeat(support(), (i) => {
      pair(posting(amount(), { date: instant(12, i) }), "date_cutoff", {
        date: instant(12, i + hours),
      });
    });
  });
  add("unit-conversion", "single", (book) => convert(book, support()));
  add("reversed-credits", "single", ({ pair }) => {
    const cents = amount();
    pair(posting(cents), "sign", { cents: -cents });
    pair(posting(-cents), "sign", { cents });
  });
  add("half-cent-ties", "single", ({ pair }) => {
    // Each source value is exactly halfway between the two displayed cents.
    const cents = amount();
    pair(posting(cents), "rounding", { cents: cents + (cents > 0n ? 1n : -1n) });
    pair(posting(0n), "rounding", { cents: direction() });
  });
  add("rate-revision", "single", ({ pair }) => {
    const line = posting();
    pair(line, "changed", { cents: line.cents + BigInt(2 + draw(80)) });
  });
  add("withdrawn", "single", ({ single }) => single("a", posting(), "only_a"));
  add("arrivals", "single", ({ single }) => {
    single("b", posting(), "only_b");
    single("b", posting(0n), "only_b");
  });
  add("spelling-collision", "single", ({ single }) => {
    const line = posting();
    single("a", line, "unexplained");
    single("a", { ...line, id: line.id.toUpperCase() }, "unexplained");
    single("b", line, "unexplained");
  });
  add("missing-line-identities", "single", ({ single }) => {
    const line = posting();
    for (const side of ["a", "b"] as const) {
      const cents = side === "a" ? line.cents : 2n * line.cents;
      single(side, { ...line, cents }, "unexplained");
      single(side, { ...line, cents: -cents }, "unexplained");
    }
  });

  add("conversion-and-repricing", "mixed", (book) => {
    convert(book, support());
    const line = posting();
    book.pair(line, "changed", { cents: line.cents + 21n });
  });
  add("credit-and-replay", "mixed", ({ pair, surplus, single }) => {
    const line = posting();
    pair(line, "sign", { cents: -line.cents });
    surplus("b", posting(), "duplicate");
    single("a", posting(), "only_a");
  });
  add("filter-and-arrival", "mixed", (book) => {
    exclude(book, support());
    book.single("b", posting(), "only_b");
  });
  add(
    "periods-and-dropout",
    "mixed",
    (book) => {
      edges(book);
      book.single("a", posting(), "only_a");
    },
    windows(),
  );
  add("rekeyed-edits", "mixed", ({ pair }) => {
    const line = posting();
    pair(line, "changed", { id: line.id.toUpperCase(), cents: line.cents - 32n });
    const other = posting();
    pair(other, "key_format", { id: ` ${other.id}` });
    pair(posting(0n), "rounding", { cents: direction() });
  });

  add("second-sale", "negative", ({ surplus }) => surplus("b", posting(), "only_b"));
  add("reused-code", "negative", ({ single }) => {
    const line = posting();
    single("a", line, "only_a");
    single("b", { ...line, id: line.id.toUpperCase() }, "only_b");
  });
  add("lost-batch", "negative", ({ single }) => {
    repeat(support(), () => single("a", posting(amount(), { category: "locker" }), "only_a"));
  });
  add("small-filter", "negative", (book) => exclude(book, 1 + draw(2)));
  add("late-files", "negative", ({ single }) => {
    single("a", posting(amount(), { date: instant(2) }), "only_a");
    single("b", posting(amount(), { date: instant(26) }), "only_b");
  });
  add(
    "sparse-period",
    "negative",
    ({ single }) => {
      repeat(support(), () =>
        single("b", posting(amount(), { category: "kiosk", date: instant(19) }), "date_cutoff"),
      );
    },
    windows(),
  );
  add("coincidental-ratio", "negative", ({ pair }) => {
    // Separate amendments add one item at its old price to several one-item orders.
    const price = BigInt(900 + draw(4000));
    repeat(support(), (i) => {
      const cents = price + 25n * BigInt(i);
      pair(posting(cents), "changed", { cents: cents + cents });
    });
  });
  add("small-conversion", "negative", (book) => convert(book, 2));
  add("replacement-refund", "negative", ({ pair }) => {
    const cents = BigInt(500 + draw(7000));
    pair(posting(cents), "changed", { cents: -cents });
  });
  add("penny-fee", "negative", ({ pair }) => {
    const line = posting();
    pair(line, "changed", { cents: line.cents + 1n });
  });
  add("balanced-adjustments", "negative", ({ pair }) => {
    const cents = amount();
    pair(posting(cents), "changed", { cents: -cents + 5n });
    pair(posting(-cents), "changed", { cents: cents - 5n });
  });
  add("different-codes", "negative", ({ single }) => {
    const cents = amount();
    single("a", posting(cents), "only_a");
    single("b", posting(cents), "only_b");
  });
  return result;
}
