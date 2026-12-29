import type { RepairAction, RepairView } from "./repair-session.js";
import type { Format } from "@gaptrace/reports";
import type { Fields } from "../../shared/compare.js";
import type { Filter, Group } from "./waterfall.js";
import type {
  Delimiter,
  LedgerCause,
  TableRow,
  KeyPreview,
  LedgerOptions,
  LedgerWarning,
  LedgerEntry,
} from "@gaptrace/engine";

export type { Fields };
export type Side = "a" | "b";
export type Pair<T> = Record<Side, T>;
export interface Source {
  data: File | string;
  delimiter: Delimiter;
}
export interface Profile {
  headers: readonly string[];
  count: number;
  suggestion: Fields;
}
export type Choices = Required<Omit<LedgerOptions, "windows">> & Pick<LedgerOptions, "windows">;
export type Preview = KeyPreview & { nfcRisk: boolean; token: string };
export type EntryNote = Extract<LedgerWarning, { entry: number }>["code"];
export interface Counts {
  groups: Pick<Group, "finding" | "count" | "rows">[];
  differences: number;
  unresolvedCount: number;
}
export interface Summary {
  groups: Group[];
  choices: Choices;
  repeatedCount: number;
  collisionCount: number;
  unknownGross: boolean;
  totals: Pair<bigint>;
  scale: number;
  gap: bigint;
  gross: bigint;
  located: bigint;
  explained: bigint;
  toleranceUnits: bigint;
  unresolvedCount: number;
  differences: number;
  offsetting: boolean;
  zeroGross: boolean;
}
export interface Item {
  id: number;
  key: string | null;
  amounts: Pair<bigint | null>;
  cause: LedgerCause;
  notes: EntryNote[];
  copyOf: LedgerEntry["copyOf"];
  factor: LedgerEntry["factor"];
  shift: LedgerEntry["shift"] | "masked";
  categorySupport: LedgerEntry["categorySupport"];
  delta: bigint;
}
export interface Page<T> {
  items: T[];
  start: number;
  total: number;
}
export type Evidence = TableRow & { side: Side };
export type ExportFormat = Format | "certificate" | "source-a" | "source-b";
export type Command =
  | { type: "repairs"; request: number; change: RepairAction }
  | { type: "report"; request: number; format: ExportFormat; contract?: File }
  | { type: "read"; sources: Pair<Source> }
  | { type: "discard" }
  | {
      type: "preview";
      a: number;
      b: number;
      hideKey: boolean;
      reply: InstanceType<typeof MessagePort>;
      rules: Choices["normalize"];
      token: string;
    }
  | { type: "compare"; fields: Pair<Fields>; choices: Choices; hidden: string[] }
  | { type: "entries"; start: number; filter: Filter; request: number }
  | { type: "rows"; id: number; start: number; request: number };
export type Reply =
  | { type: "repairs"; request: number; view: RepairView | null }
  | { type: "report"; request: number; format: ExportFormat; file: Blob | null }
  | { type: "ready"; version: string }
  | { type: "profiles"; profiles: Pair<Profile> }
  | { type: "counts"; counts: Counts }
  | { type: "result"; summary: Summary; entries: Page<Item> }
  | { type: "entries"; request: number; entries: Page<Item> }
  | { type: "rows"; id: number; request: number; rows: Page<Evidence> }
  | { type: "error"; message: string; stage: "read" | "compare" };
