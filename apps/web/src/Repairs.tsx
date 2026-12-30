import { repairTemplates } from "@gaptrace/reports";
import type { Repair } from "@gaptrace/engine";
import { useLayoutEffect, useRef } from "react";
import { Dialog, sides } from "./common.js";
import { Icon } from "./icons.js";
import type { Summary } from "./protocol.js";
import type { RepairAction, RepairView } from "./repair-session.js";
import { amount } from "./waterfall.js";
import "./repairs.css";

export type RepairState = { busy: boolean; view: RepairView | null };

function description(edit: Repair) {
  const side = edit.side.toUpperCase();
  if (edit.kind === "duplicate") return `Keep ${side}${edit.copyOf}`;
  if (edit.kind === "sign") return "Multiply by −1";
  return `Multiply by ${edit.numerator}/${edit.denominator}`;
}

function Templates({ kinds }: { kinds: Repair["kind"][] }) {
  return (
    <details className="repair-sql">
      <summary>SQL templates</summary>
      <p>
        Examples only. Use one target per query on a reviewed snapshot with unique, non-null row
        IDs. Bind the verified ID and check its original amount first. Use exact integer units with
        enough precision. Worksheet row numbers are for review only.
      </p>
      {kinds.map((kind) => {
        const template = repairTemplates[kind];
        return (
          <div key={kind}>
            <h3>{template.title}</h3>
            <p>{template.check}</p>
            <pre>
              <code>{template.sql}</code>
            </pre>
          </div>
        );
      })}
    </details>
  );
}

function Comparison({
  summary: s,
  view: v,
  busy,
}: {
  summary: Summary;
  view: RepairView;
  busy: boolean;
}) {
  const { side } = v;
  const prediction = busy ? null : v.prediction;
  const measured = busy ? null : v.measured;
  const value = (n: bigint | undefined, signed = false) => amount(n ?? null, s.scale, signed);
  return (
    <>
      <table className="repair-comparison" aria-label="Repair comparison">
        <thead>
          <tr>
            <th scope="col">Amount</th>
            <th scope="col">Original</th>
            <th scope="col">Predicted</th>
            <th scope="col">Rerun</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{side.toUpperCase()} total</th>
            <td>{value(s.totals[side])}</td>
            <td>{value(prediction?.[side])}</td>
            <td>{value(measured?.[side])}</td>
          </tr>
          <tr>
            <th scope="row">Net gap</th>
            <td>{value(s.gap, true)}</td>
            <td>{value(prediction?.gap, true)}</td>
            <td>{value(measured?.gap, true)}</td>
          </tr>
          <tr>
            <th scope="row">Gross</th>
            <td>{value(s.gross)}</td>
            <td>—</td>
            <td>{value(measured?.gross)}</td>
          </tr>
        </tbody>
      </table>
      <div role="status" className="repair-outcome">
        {busy ? (
          "Updating the copy…"
        ) : measured ? (
          <>
            <strong>
              <Icon name="CheckCircle2" />
              Prediction matched
            </strong>
            <p>
              Measured gap {value(measured.gap, true)}.{" "}
              {measured.differences === 1
                ? "1 difference remains"
                : `${measured.differences} differences remain`}
              .{measured.grouped && ` ${measured.unresolved} unresolved. Gross is grouped.`}
              {measured.matchedWithWarnings > 0 &&
                (measured.matchedWithWarnings === 1
                  ? " 1 matched entry still has warnings."
                  : ` ${measured.matchedWithWarnings} matched entries still have warnings.`)}
            </p>
          </>
        ) : prediction ? (
          <>Predicted gap {value(prediction.gap, true)}. Rerun to measure gross.</>
        ) : (
          "Select a change to predict the remaining gap."
        )}
      </div>
    </>
  );
}

export function Repairs({
  summary,
  state,
  change,
  close,
}: {
  summary: Summary;
  state: RepairState;
  change: (action: RepairAction) => void;
  close: () => void;
}) {
  const { view, busy } = state;
  const groups = summary.groups;
  const hasCutoff = groups.some((g) => g.finding === "date_cutoff");
  const hasMissing = groups.some(
    (g) => g.finding === "only_a" || g.finding === "only_b" || g.finding === "category_filter",
  );
  const focus = useRef<HTMLInputElement>(null);
  const start = view?.start;
  const previous = useRef(start);
  useLayoutEffect(() => {
    if (previous.current !== undefined && start !== previous.current) focus.current?.focus();
    previous.current = start;
  }, [start]);
  return (
    <Dialog title="Simulate repairs" close={close}>
      <div className="repair-body" aria-busy={busy}>
        <p>Test a copy. Files, exports and certificates stay unchanged.</p>
        {!view ? (
          busy ? (
            <p role="status">Checking eligible rows…</p>
          ) : (
            <p role="alert">
              Could not check this simulation. Close it and compare the original files again.
            </p>
          )
        ) : (
          <>
            <div className="repair-toolbar">
              <fieldset aria-label="File to simulate" className="repair-side">
                {sides.map((side) => (
                  <button
                    type="button"
                    key={side}
                    aria-pressed={side === view.side}
                    aria-disabled={busy}
                    onClick={() => {
                      if (side !== view.side) change({ action: "open", side });
                    }}
                  >
                    Copy of {side.toUpperCase()}
                  </button>
                ))}
              </fieldset>
              {view.total > 0 && (
                <span>
                  {view.selected} of {view.total} selected
                </span>
              )}
            </div>
            {view.total > 0 ? (
              <>
                <div className="repair-list">
                  {view.items.map(({ edit, checked }, i) => (
                    <label key={edit.side + edit.row} className="repair-line">
                      <input
                        type="checkbox"
                        ref={i === 0 ? focus : undefined}
                        checked={checked}
                        aria-disabled={busy}
                        onChange={() => change({ action: "select", index: view.start + i })}
                      />
                      <span>
                        {repairTemplates[edit.kind].title} · {edit.side.toUpperCase()}
                        {edit.row}
                        <small>
                          Entry {edit.entry} · {description(edit)}
                        </small>
                      </span>
                      <span className="repair-amount">
                        {amount(edit.before, summary.scale)} <span aria-hidden="true">→</span>
                        <span className="visually-hidden"> to </span>{" "}
                        <b>{edit.after === null ? "Removed" : amount(edit.after, summary.scale)}</b>
                      </span>
                    </label>
                  ))}
                </div>
                {view.total > 1 && (
                  <div className="repair-page">
                    <button
                      type="button"
                      className="plain"
                      onClick={() =>
                        change({ action: view.total === view.selected ? "clear" : "all" })
                      }
                    >
                      {view.total === view.selected ? "Clear all" : "Select all"}
                    </button>
                    {view.total > view.items.length && (
                      <div>
                        <button
                          type="button"
                          className="icon"
                          aria-label="Previous repairs"
                          disabled={view.start === 0}
                          onClick={() => change({ action: "previous" })}
                        >
                          <Icon name="ArrowLeft" />
                        </button>
                        <span>
                          {view.start + 1}–{view.start + view.items.length} of {view.total}
                        </span>
                        <button
                          type="button"
                          className="icon"
                          aria-label="Next repairs"
                          disabled={view.start + view.items.length >= view.total}
                          onClick={() => change({ action: "next" })}
                        >
                          <Icon name="ArrowRight" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <div className="repair-review">
                  <Comparison summary={summary} view={view} busy={busy} />
                  <button
                    type="button"
                    className="primary"
                    disabled={!view.prediction}
                    aria-disabled={busy || !view.prediction}
                    onClick={() => change({ action: "run" })}
                  >
                    <Icon name="Play" />
                    Run on copy
                  </button>
                </div>
                <p>
                  Confirm{" "}
                  {new Intl.ListFormat("en").format(
                    view.kinds.map(
                      (kind) =>
                        ({
                          duplicate: "the surplus posting",
                          sign: "the sign convention",
                          factor: "the conversion ratio",
                        })[kind],
                    ),
                  )}{" "}
                  with the source owner. Rows start at 1 after the header.
                </p>
              </>
            ) : (
              <p className="repair-empty">
                {summary.choices.grain === "aggregate"
                  ? "Choose individual postings in Edit columns to inspect row changes."
                  : `No eligible changes in ${view.side.toUpperCase()}. Only exact copies, opposite signs and supported unit conversions can be simulated.`}
              </p>
            )}
            {hasCutoff && (
              <p className="repair-note">
                Re-export both sources for the same reporting window. Filtering existing rows cannot
                recover an event outside the export.
              </p>
            )}
            {hasMissing && (
              <p className="repair-note">
                Check the import log and re-export from the source to recover missing rows.
              </p>
            )}
            {summary.unresolvedCount > 0 && (
              <p className="repair-note">
                Unresolved groups stay together. Confirm their identities before making changes.
              </p>
            )}
            {!!view.kinds.length && <Templates kinds={view.kinds} />}
          </>
        )}
      </div>
    </Dialog>
  );
}
