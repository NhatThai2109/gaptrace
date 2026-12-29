import type { MappingIssue } from "@gaptrace/engine";
import type { InputResult } from "../../shared/input.js";
import type { Side } from "./protocol.js";

type Problem = Extract<InputResult, { status: "INCONCLUSIVE" }>["issue"] | MappingIssue;
const advice: Record<Problem["code"], string> = {
  source_too_large: "Choose a file of 64 MiB or less.",
  field_too_large: "Reduce the field to 1 MiB or less.",
  too_many_columns: "Select up to 512 columns.",
  too_many_rows: "Select up to 200,000 data rows.",
  invalid_delimiter: "Use commas or tabs to separate columns.",
  invalid_source: "Reopen the file or paste the data again.",
  invalid_utf8: "Save the file as UTF-8 and try again.",
  invalid_unicode: "Paste valid Unicode text.",
  nul: "Remove the null character or save the file as UTF-8.",
  stray_quote: "Quote the entire cell and double any embedded quotes.",
  after_quote: "Check the delimiter and text after the closing quote.",
  unterminated_quote: "Add the missing closing quote.",
  bare_cr: "Save with LF or CRLF line endings.",
  empty_source: "Include a header and at least one data row.",
  no_data: "Add at least one data row below the header.",
  duplicate_header: "Give each column a distinct header.",
  empty_header: "Give this column a name.",
  blank_record: "Remove the empty record.",
  ragged_record: "Check the delimiter and column count against the header.",
  missing_key: "Fill in the missing key or choose another column.",
  invalid_mapping: "Choose distinct key and amount columns.",
  blank: "Provide the missing amount. Blank cells cannot count as zero.",
  syntax: "Check the amount and number format. Use digits without currency signs.",
  precision: "Use at most 12 decimal places.",
  integer_too_long: "Use up to 38 digits before the decimal point.",
  mixed_format: "Use one consistent number format throughout this column.",
  ambiguous_format: "Choose a number format. This amount has two possible readings.",
  invalid_format: "Check the number format.",
  empty_column: "Choose a column containing amounts.",
  invalid_options: "Review the selected columns and formats.",
  invalid_scale: "Review the decimal places in both files.",
  key_arity: "Choose one key column on each side.",
};
export function diagnostic(issue: Problem, side?: Side) {
  const source = "side" in issue ? issue.side : side;
  const parts = [];
  if (source) parts.push(`File ${source.toUpperCase()}`);
  if ("row" in issue) parts.push(issue.row ? `row ${issue.row}` : "header");
  if ("column" in issue) parts.push(`column ${issue.column}`);
  return [...parts, advice[issue.code]].join(" · ");
}
