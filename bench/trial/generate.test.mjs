import assert from "node:assert/strict";
import test from "node:test";
import { generate } from "./generate.mjs";

// Test seeds only. No timed session uses these fixtures as input.
const seeds = [0, 1, 42, 123456789, 0x80000000, 0xffffffff];

function read(csv) {
  const lines = csv.split("\n");
  assert.equal(lines.shift(), "id,amount");
  assert.equal(lines.pop(), "");
  assert.equal(lines.length, 51);
  const groups = new Map();
  for (const line of lines) {
    assert.match(line, /^[A-Z]+[0-9]+,-?[1-9][0-9]*\.[0-9]{2}$/);
    const [id, amount] = line.split(",");
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(BigInt(amount.replace(".", "")));
  }
  return groups;
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0n);
}

function checkTask({ a, b, answer }) {
  const left = read(a);
  const right = read(b);
  assert.equal(left.size, 48);
  assert.equal(right.size, 47);
  const keys = [];
  const changes = [];
  const controls = [];
  let gap = 0n;
  for (const [id, before] of left) {
    const after = right.get(id) ?? [];
    const delta = sum(after) - sum(before);
    if (delta === 0n) {
      assert.deepEqual(before.sort(), after.sort());
      if (before.length === 2) {
        const [x, y] = before;
        controls.push(x === y ? "copy" : x === -y ? "opposite" : "different");
      }
      continue;
    }
    keys.push(id);
    gap += delta;
    assert.equal(before.length, 1);
    const [amount] = before;
    if (!after.length) {
      changes.push("omission");
    } else if (after.length === 2) {
      assert.deepEqual(after, [amount, amount]);
      changes.push("copy");
    } else {
      assert.equal(after.length, 1);
      changes.push(after[0] === -amount ? "reversal" : "edit");
    }
  }
  assert.deepEqual(controls.sort(), ["copy", "different", "opposite"]);
  assert.deepEqual(changes.sort(), ["copy", "edit", "omission", "reversal"]);
  assert.equal(new Set(keys.map((id) => left.get(id)[0])).size, 4);
  assert.deepEqual(answer.keys, keys.sort());
  assert.match(answer.gap, /^-?(?:0|[1-9][0-9]*)\.[0-9]{2}$/);
  assert.notEqual(gap, 0n);
  assert.equal(BigInt(answer.gap.replace(".", "")), gap);
  return new Set(left.keys());
}

test("each seed reproduces a distinct pair with equal workloads and known changes", () => {
  const samples = new Set();
  for (const seed of seeds) {
    const pair = generate(seed);
    assert.deepEqual(generate(seed), pair);
    assert.equal(pair.length, 2);
    const [first, second] = pair.map(checkTask);
    assert.equal(first.intersection(second).size, 0);
    assert.notEqual(pair[0].answer.gap, pair[1].answer.gap);
    samples.add(pair[0].a);
  }
  assert.equal(samples.size, seeds.length);
});

test("invalid seeds cannot silently alias a valid seed", () => {
  for (const seed of [-1, 2 ** 32, 1.5, NaN, "42", undefined]) {
    assert.throws(() => generate(seed), RangeError);
  }
});
