import type { KeyGroup } from "./identity.js";

type SignGroup = KeyGroup<{ readonly units: bigint }>;

export function isSignPair(_group: SignGroup, _aggregate: boolean): boolean {
  return false;
}
