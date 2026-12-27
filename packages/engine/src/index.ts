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
