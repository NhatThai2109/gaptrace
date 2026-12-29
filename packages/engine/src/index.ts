// Build identity only. The engine never reads a manifest at runtime.
export const ENGINE_VERSION = "0.0.0";

export {
  parseAmount,
  type AmountCellError,
  type AmountFormat,
  type AmountResult,
} from "./amount.js";
export {
  parseAmountColumns,
  type AmountColumn,
  type AmountColumnOptions,
  type AmountColumnsResult,
  type AmountIssue,
} from "./amount-columns.js";
export {
  MAX_SOURCE_BYTES,
  parseTable,
  type Delimiter,
  type Table,
  type TableIssue,
  type TableResult,
  type TableRow,
} from "./table.js";
export {
  suggestColumns,
  type ColumnProfile,
  type ColumnSuggestions,
} from "./suggestions.js";
export {
  prepareTables,
  type ColumnMapping,
  type MappingIssue,
  type PreparedRow,
  type PreparedTable,
  type PreparedTables,
} from "./mapping.js";
export type { ReportingWindow, ReportingWindows } from "./instant.js";
export type { FactorEvidence } from "./postings.js";
export {
  buildLedger,
  type Ledger,
  type LedgerCause,
  type LedgerEntry,
  type LedgerResult,
  type LedgerSide,
  type LedgerWarning,
} from "./ledger.js";
export {
  normalizeKey,
  previewKeys,
  type KeyPreview,
  type LedgerOptions,
  type Normalization,
} from "./identity.js";
export { evaluatePolicy, validPolicyDate, type Decision, type PolicyRules } from "./policy.js";
export { instant as parseInstant } from "./instant.js";
export {
  convertUnitsExactly,
  planRepairs,
  type Repair,
  type RepairPlan,
  type RepairPreview,
  type RepairTotals,
  type RepairMeasurement,
} from "./repairs.js";
