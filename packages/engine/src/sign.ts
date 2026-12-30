import type { KeyGroup } from "./identity.js";

type SignGroup = KeyGroup<{ readonly units: bigint }>;

export function isSignPair(group: SignGroup, aggregate: boolean): boolean {
  const { a, b, collision, repeated } = group;
  if (aggregate || collision || repeated || a.length !== 1 || b.length !== 1) return false;

  const left = a[0]?.units;
  const right = b[0]?.units;
  return left !== undefined && left !== 0n && right === -left;
}
