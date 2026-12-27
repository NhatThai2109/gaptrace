import type { Delimiter, LedgerCause, TableRow } from "@gaptrace/engine";

export type Side = "a" | "b";
export type Pair<T> = Record<Side, T>;
export interface Source {
  data: File | string;
  delimiter: Delimiter;
}
export interface Fields {
  key: number;
  measure: number;
  format: "auto" | "dot" | "comma";
}
export interface Profile {
  headers: readonly string[];
  count: number;
  suggestion: Fields;
}
export interface Summary {
  totals: Pair<bigint>;
  scale: number;
  gap: bigint;
  gross: bigint;
  located: bigint;
  explained: bigint;
  unresolvedCount: number;
  differences: number;
  offsetting: boolean;
  zeroGross: boolean;
}
export interface Item {
  id: number;
  key: string;
  amounts: Pair<bigint | null>;
  cause: LedgerCause;
  delta: bigint;
}
export interface Page<T> {
  items: T[];
  start: number;
  total: number;
}
export type Evidence = TableRow & { side: Side };
export type Command =
  | { type: "read"; sources: Pair<Source> }
  | { type: "compare"; fields: Pair<Fields> }
  | { type: "entries"; start: number; differences: boolean }
  | { type: "rows"; id: number; start: number };
export type Reply =
  | { type: "ready"; version: string }
  | { type: "profiles"; profiles: Pair<Profile> }
  | { type: "result"; summary: Summary; entries: Page<Item> }
  | { type: "entries"; entries: Page<Item> }
  | { type: "rows"; id: number; rows: Page<Evidence> }
  | { type: "error"; message: string; stage: "read" | "compare" };
