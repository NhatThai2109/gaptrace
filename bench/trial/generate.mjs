// Mulberry32 uses all 32 seed bits and accepts zero.
function sampler(seed) {
  return (limit) => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return Math.floor((((x ^ (x >>> 14)) >>> 0) / 2 ** 32) * limit);
  };
}

function shuffle(items, draw) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    const item = items[i];
    items[i] = items[j];
    items[j] = item;
  }
  return items;
}

function decimal(cents) {
  const value = cents < 0n ? -cents : cents;
  return `${cents < 0n ? "-" : ""}${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

function csv(rows, draw) {
  return (
    "id,amount\n" +
    shuffle(rows, draw)
      .map(([id, amount]) => `${id},${decimal(amount)}\n`)
      .join("")
  );
}

function task(draw, prefix, previousGap) {
  const batch = 101 + draw(99);
  const ids = shuffle(
    Array.from({ length: 48 }, (_, i) => `${prefix}${batch}${11 + i}`),
    draw,
  );
  // Draw from disjoint bands so the copy and omission always have different magnitudes.
  const values = shuffle(
    Array.from({ length: 52 }, (_, i) => BigInt(i + 1) * 1000n + BigInt(draw(1000))),
    draw,
  );
  const rows = ids.map((id, i) => [id, i % 4 === 0 ? -values[i] : values[i]]);
  const [[reverse, original], [edit, before], [, copy], [, omitted]] = rows;

  // Three distinct replacements leave a choice after excluding zero and the first gap.
  const partial = -2n * original + copy - omitted - before;
  const after = values
    .slice(48, 51)
    .find((value) => partial + value !== 0n && decimal(partial + value) !== previousGap);

  // Unchanged groups also contain opposite signs, different amounts and exact copies.
  const clean = [...rows.slice(4), [ids[4], values[4]], [ids[5], values[51]], rows[6]];
  const a = [...clean, ...rows.slice(0, 4)];
  const b = [...clean, [reverse, -original], [edit, after], rows[2], rows[2]];
  return {
    a: csv(a, draw),
    b: csv(b, draw),
    answer: { gap: decimal(partial + after), keys: ids.slice(0, 4).sort() },
  };
}

export function generate(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError("Expected an unsigned 32-bit integer seed");
  }
  const draw = sampler(seed);
  const first = task(draw, "GX");
  return [first, task(draw, "QX", first.answer.gap)];
}
