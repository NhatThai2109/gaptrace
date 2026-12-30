import { sides } from "./common.js";
import type { Item, Summary } from "./protocol.js";

function offset(value: bigint) {
  const sign = value < 0n ? "−" : "+";
  const ns = value < 0n ? -value : value;
  for (const [unit, size] of [
    ["h", 3600000000000n],
    ["min", 60000000000n],
    ["s", 1000000000n],
    ["ms", 1000000n],
    ["µs", 1000n],
  ] as const)
    if (ns % size === 0n) return `${sign}${ns / size} ${unit}`;
  return `${sign}${ns} ns`;
}

export function ContextNotes({ item }: { item: Item }) {
  const { notes, shift } = item;
  if (notes.includes("context_conflict")) return <small>Conflicting signals</small>;
  return (
    <>
      {notes.includes("cutoff_hint") && <small>Cutoff hint</small>}
      {notes.includes("category_hint") && <small>Category hint</small>}
      {notes.includes("window_mismatch") && <small>Check reporting windows</small>}
      {notes.includes("date_unverified") && <small>Check event time</small>}
      {shift && shift !== "masked" && item.cause !== "date_cutoff" && (
        <small>
          {notes.includes("shift_hint") ? "Shift hint" : "Time shift"} · {offset(shift.offsetNs)}
        </small>
      )}
      {notes.includes("metadata_mismatch") &&
        (!shift || item.cause === "unexplained" || item.delta !== 0n) && (
          <small>Mapped fields differ</small>
        )}
    </>
  );
}

export function ContextEvidence({ item, summary }: { item: Item; summary: Summary }) {
  const { notes, shift, categorySupport } = item;
  const { windows } = summary.choices;
  const conflict = notes.includes("context_conflict");
  const cutoff = notes.includes("cutoff_hint") || (item.cause === "date_cutoff" && !shift);
  const mismatch = notes.includes("window_mismatch");
  return (
    <>
      {notes.includes("metadata_mismatch") &&
        (!shift || item.cause === "unexplained" || item.delta !== 0n) && (
          <p>
            Review the mapped fields in the original rows. A difference in time or category alone
            cannot explain a change in amount.
          </p>
        )}
      {shift === "masked" && <p>Time offset hidden.</p>}
      {shift && shift !== "masked" && (
        <div className="rule-detail">
          <strong>
            B − A = {offset(shift.offsetNs)} · {shift.support} comparable{" "}
            {shift.support === 1 ? "key" : "keys"}
          </strong>
          <p>
            {notes.includes("shift_hint")
              ? "Time differences need at least three keys with the same nonzero shift. This is a hint only."
              : "All comparable time changes share this offset. Check the original timestamps and time zones. A shift cannot explain an amount change."}
          </p>
        </div>
      )}
      {conflict && (
        <p className="context-error">
          The window and the absent category both fit these rows. Neither contributes to explained
          gross.
        </p>
      )}
      {notes.includes("date_unverified") && (
        <p>
          Check for a missing UTC offset, an invalid timestamp or a repeated key. The cutoff is
          unverified.
        </p>
      )}
      {cutoff && !windows && (
        <p>
          This time falls outside the other file’s observed range. Confirm both reporting windows
          before attributing the difference.
        </p>
      )}
      {windows && (cutoff || mismatch) && (
        <div className="rule-detail">
          <strong>Reporting windows · start included, end excluded</strong>
          {sides.map((side) => (
            <p key={side}>
              {side.toUpperCase()} · <span className="bound">{windows[side].start}</span> →{" "}
              <span className="bound">{windows[side].end}</span>
            </p>
          ))}
          {mismatch && item.cause !== "only_a" && item.cause !== "only_b" ? (
            <p>At least one event has an invalid time or falls outside its declared period.</p>
          ) : mismatch ? (
            <p>
              This row falls outside its own period or inside both. Check export times and late
              arrivals.
            </p>
          ) : (
            notes.includes("cutoff_hint") &&
            !conflict && (
              <p>
                This row fits a cutoff, but the full set does not. Check all dates and unmatched
                rows.
              </p>
            )
          )}
        </div>
      )}
      {categorySupport !== undefined && (
        <div className="rule-detail">
          <strong>
            {categorySupport} independent {categorySupport === 1 ? "key" : "keys"} in this category
          </strong>
          <p>
            {conflict
              ? "Check the export period and category filters before assigning a cause."
              : notes.includes("category_hint")
                ? "The category is absent from the other file. Check for three unique unmatched keys, a matched control, complete categories and comparable periods."
                : "The category is absent from the other file and another category has a matching key. Verify the report filters with the source owner."}
          </p>
        </div>
      )}
    </>
  );
}
