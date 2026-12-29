import { useLayoutEffect, useRef } from "react";
import { Bridge } from "./Bridge.js";
import { amount, coverage, findingOf, labels, type Filter } from "./waterfall.js";
import { ContextEvidence, ContextNotes } from "./ContextEvidence.js";
import { visibleKey, describeChoices } from "./Identity.js";
import { Icon } from "./icons.js";
import { Dialog } from "./common.js";
import type { Evidence, Fields, Item, Page, Pair, Profile, Summary } from "./protocol.js";

const reasons = {
  duplicate:
    "A surplus row exactly matches a paired row in this file. The copies are interchangeable. Confirm the posting rule before removing anything.",
  key_format: "The selected transformations align different raw keys with equal amounts.",
  matched: "The key, amount and all other mapped fields agree.",
  date_cutoff:
    "This event falls within its own reporting window and outside the other one. All eligible one-sided postings fit their respective windows.",
  category_filter:
    "These rows are consistent with a category missing from one export. The difference alone cannot establish who applied a filter.",
  sign: "These postings have the same absolute amount and opposite signs. Check the sign convention in each source before changing either record.",
  factor:
    "The same ratio holds across all changed postings with nonzero amounts of the same sign. Check the source units and calculation rules before drawing a conclusion.",
  rounding:
    "The difference falls within the selected tolerance. Check the source precision to confirm whether rounding caused it.",
  changed: "The same key has different amounts. Check the source records for the reason.",
  only_a:
    "This posting has no counterpart in B. The reason is unknown. Check the import log or request a fresh export.",
  only_b:
    "This posting has no counterpart in A. The reason is unknown. Check the import log or request a fresh export.",
  unexplained:
    "These rows have no unambiguous posting assignment. Keep them together until you can confirm their identity.",
};

const digits = new Intl.NumberFormat("en-US");
function ratio({ numerator, denominator }: NonNullable<Item["factor"]>) {
  return denominator === 1n ? String(numerator) : `${numerator}/${denominator}`;
}

function Pager({
  page,
  load,
  size,
}: {
  page: Page<unknown>;
  load: (start: number) => void;
  size: number;
}) {
  if (page.total <= size) return null;
  return (
    <div className="pager">
      <button
        type="button"
        className="icon"
        aria-label="Previous page"
        disabled={!page.start}
        onClick={() => load(page.start - size)}
      >
        <Icon name="ArrowLeft" />
      </button>
      <span aria-live="polite">
        {page.start + 1}–{page.start + page.items.length} of {page.total}
      </span>
      <button
        type="button"
        className="icon"
        aria-label="Next page"
        disabled={page.start + page.items.length >= page.total}
        onClick={() => load(page.start + size)}
      >
        <Icon name="ArrowRight" />
      </button>
    </div>
  );
}

function describeEntry(item: Item, aggregate: boolean) {
  if (item.notes.includes("key_collision"))
    return "Distinct raw keys in the same source collapsed into this key. No rows were paired.";
  if (item.notes.includes("within_key_offset"))
    return "The group totals agree but the underlying amounts differ. No item-level result can be inferred.";
  if (item.cause === "date_cutoff" && item.shift)
    return "Event times differ by a constant offset. Both amounts agree.";
  if (item.cause === "unexplained" && item.notes.includes("metadata_mismatch"))
    return "The amounts agree, but the mapped fields do not fully reconcile.";
  if (aggregate && (item.cause === "only_a" || item.cause === "only_b")) {
    const missing = item.cause === "only_a" ? "B" : "A";
    return `This group has no counterpart in ${missing}. The reason is unknown. Check the keys and export settings.`;
  }
  return reasons[item.cause];
}

export function RowEvidence({
  fields,
  summary,
  item,
  profiles,
  rows,
  load,
  close,
}: {
  fields: Pair<Fields>;
  summary: Summary;
  item: Item;
  profiles: Pair<Profile>;
  rows: Page<Evidence>;
  load: (start: number) => void;
  close: () => void;
}) {
  const firstRow = useRef<HTMLHeadingElement>(null);
  const pageStart = useRef(rows.start);
  useLayoutEffect(() => {
    if (pageStart.current !== rows.start) {
      firstRow.current?.focus({ preventScroll: true });
      firstRow.current?.scrollIntoView({ block: "start" });
      pageStart.current = rows.start;
    }
  }, [rows.start]);
  const { factor, delta } = item;
  const within = item.notes.includes("within_tolerance");
  return (
    <Dialog title="Row evidence" close={close}>
      <h3 className="key">
        <bdi>{item.key === null ? `Entry ${item.id}` : visibleKey(item.key)}</bdi>
      </h3>
      {!item.notes.includes("context_conflict") && (
        <p>{describeEntry(item, summary.choices.grain === "aggregate")}</p>
      )}
      <ContextEvidence item={item} summary={summary} />
      {factor && (
        <div className="rule-detail">
          <strong>
            B/A = {ratio(factor)} · {digits.format(factor.support)} comparable keys
          </strong>
          {item.notes.includes("factor_hint") && (
            <p>
              This ratio is a hint only. A factor needs at least 3 keys and at least 2 distinct
              absolute amounts on each side.
            </p>
          )}
        </div>
      )}
      {(item.cause === "rounding" || within) && (
        <div className="rule-detail">
          <strong>
            |B − A| = {amount(delta < 0n ? -delta : delta, summary.scale)} ≤{" "}
            {amount(summary.toleranceUnits, summary.scale)}
          </strong>
          <p>
            {within
              ? "Also within tolerance. Only the primary finding contributes to explained gross."
              : "The full difference still counts toward gross."}
          </p>
        </div>
      )}
      {item.copyOf && (
        <p>
          Paired copy in {item.copyOf.side.toUpperCase()}
          {item.copyOf.row}. Its amount is counted only in the matched entry.
        </p>
      )}
      {item.notes.includes("ambiguous_copy") && (
        <p>
          Other columns differ among the possible copies. The surplus cannot be identified reliably.
        </p>
      )}
      {item.notes.includes("key_format") && (
        <p>Raw keys differ across files. Formatting alone cannot explain an amount change.</p>
      )}
      <p>Rows start at 1 after the header.</p>
      {rows.items.map(({ side, row, cells }, index) => (
        <div className={`record ${side}`} key={side + row}>
          <h3 tabIndex={-1} ref={index === 0 ? firstRow : undefined}>
            {side.toUpperCase() + row}
          </h3>
          <dl>
            {profiles[side].headers.map((header, i) => (
              <div key={header} className={fields[side].date === i + 1 ? "event-field" : undefined}>
                <dt>
                  <bdi>{header}</bdi>
                </dt>
                <dd>
                  <bdi>{cells[i]}</bdi>
                  {fields[side].key === i + 1 && visibleKey(cells[i] ?? "") !== cells[i] && (
                    <div>
                      <bdi>{visibleKey(cells[i] ?? "")}</bdi>
                    </div>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <Pager page={rows} load={load} size={8} />
    </Dialog>
  );
}

function finding(s: Summary) {
  if (
    s.unresolvedCount &&
    s.groups.every((g) => g.finding === "unexplained" || g.finding === "matched") &&
    !s.offsetting &&
    !s.zeroGross
  )
    return "All differences remain unresolved.";
  if (s.zeroGross) return "The amounts balance. Some keys still need review.";
  if (s.offsetting)
    return s.gap === 0n
      ? "Equal totals hide offsetting differences."
      : "Some differences offset each other.";
  if (s.repeatedCount && !s.unresolvedCount && s.gross === 0n && !s.zeroGross)
    return "Amounts match. Review repeated keys.";
  if (!s.differences) return "All selected keys and amounts match.";
  return s.differences === 1
    ? "One entry needs review."
    : `${s.differences.toLocaleString("en-US")} entries need review.`;
}

export function Results({
  summary: s,
  entries,
  profiles,
  names,
  fields,
  edit,
  inspect,
  filter,
  loading,
  load,
}: {
  summary: Summary;
  entries: Page<Item>;
  profiles: Pair<Profile>;
  names: Pair<string>;
  fields: Pair<Fields>;
  edit: () => void;
  inspect: (item: Item) => void;
  filter: Filter;
  loading: boolean;
  load: (start: number, filter: Filter) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(entries);
  useLayoutEffect(() => {
    if (previous.current !== entries) heading.current?.focus();
    previous.current = entries;
  }, [entries]);
  const hiddenKeys = entries.items[0]?.key === null;
  const selected = filter === "all" || filter === "review" ? undefined : filter;
  return (
    <div className="sheet results">
      <div className={`finding${s.differences ? "" : " clean"}`}>
        {s.differences ? <Icon name="AlertTriangle" /> : <Icon name="CheckCircle2" />}
        <h2>{finding(s)}</h2>
      </div>
      <dl className="metrics">
        {[
          { name: "Net difference", value: amount(s.gap, s.scale, true) },
          { name: "Grouped gross", value: amount(s.gross, s.scale) },
          {
            name: "Located",
            value: amount(s.located, s.scale),
            share: coverage(s.located, s.gross),
          },
          {
            name: "Explained",
            value: amount(s.explained, s.scale),
            share: coverage(s.explained, s.gross),
          },
          { name: "Unresolved groups", value: String(s.unresolvedCount) },
        ].map(({ name, value, share }) => (
          <div key={name}>
            <dt>
              {name}
              {share && (
                <>
                  {" "}
                  <span className="coverage">{share}</span>
                </>
              )}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Bridge {...{ s, profiles, names, fields, edit }} select={(finding) => load(0, finding)} />
      <div className="explanation">
        <p>
          Net is B minus A. Grouped gross adds the absolute differences per entry. Located excludes
          unresolved groups. Explained counts only supported patterns. Both percentages use grouped
          gross{s.gross === 0n ? " and are unavailable at zero gross" : ""}.
        </p>
        <div className="run-rules">
          <span>{describeChoices(s.choices)}</span>
          <span>
            {s.toleranceUnits === 0n
              ? "Tolerance off"
              : `Tolerance ${amount(s.toleranceUnits, s.scale)}`}
          </span>
          {fields.a.date > 0 && s.choices.grain === "posting" && (
            <span>{s.choices.windows ? "Windows confirmed" : "Windows unconfirmed"}</span>
          )}
          {s.repeatedCount > 0 && (
            <strong>
              {s.repeatedCount} non-unique {s.repeatedCount === 1 ? "key" : "keys"}
            </strong>
          )}
          {s.collisionCount > 0 && (
            <strong>
              {s.collisionCount} {s.collisionCount === 1 ? "collision" : "collisions"}
            </strong>
          )}
        </div>
        {s.choices.grain === "posting" && (
          <p className="rule-order">
            Check identity and collisions first, then common rows and surplus copies.
            <br />
            Priority for changed pairs · Opposite signs → Constant factor → Possible rounding →
            Value changed
            {fields.a.date > 0 && (
              <>
                <br />
                Equal amounts · Key formatting → Supported time shift. Conflicting fields stay
                unresolved.
              </>
            )}
          </p>
        )}
        {Boolean(fields.a.date || fields.a.category) && (
          <div className="rule-order">
            {s.choices.grain === "posting"
              ? "One-sided entries · Reporting cutoff → Absent category → Only in A or B. Conflicts and hints add no explained amount."
              : "Time and category patterns are off for totals by key."}
          </div>
        )}
        {s.unknownGross && <p>Item-level gross is unknown.</p>}
      </div>
      <div className="toolbar">
        <h2 id="entries" tabIndex={-1} ref={heading}>
          {hiddenKeys ? "Entry breakdown" : "Key breakdown"}
          {selected && ` · ${labels[selected]}`}
        </h2>
        {selected && !loading && (
          <button type="button" className="plain" onClick={() => load(0, "all")}>
            Show all entries
          </button>
        )}
      </div>
      <div className="filter">
        {!selected && (
          <label>
            <input
              type="checkbox"
              checked={filter === "review"}
              disabled={!s.differences}
              onChange={(e) => load(0, e.target.checked ? "review" : "all")}
            />
            Needs review only ({s.differences})
          </label>
        )}
        <span>Select {hiddenKeys ? "an entry" : "a key"} to inspect rows</span>
      </div>
      {loading ? (
        <p role="status">Loading entries…</p>
      ) : (
        <>
          <table className="entry-table" aria-label="Amounts by comparison entry">
            <thead>
              <tr>
                <th scope="col">{hiddenKeys ? "Entry" : "Key"}</th>
                <th scope="col">Finding</th>
                <th scope="col">Amount A</th>
                <th scope="col">Amount B</th>
                <th scope="col">B − A</th>
              </tr>
            </thead>
            <tbody>
              {entries.items.map((item) => {
                const key = item.key === null ? `Entry ${item.id}` : visibleKey(item.key);
                return (
                  <tr key={item.id}>
                    <th scope="row">
                      <button
                        type="button"
                        className="plain key"
                        aria-label={
                          item.key === null
                            ? `Inspect entry ${item.id}`
                            : `Inspect ${key}${item.notes.includes("repeated_key") ? `, entry ${item.id}` : ""}`
                        }
                        onClick={() => inspect(item)}
                      >
                        <bdi>{key}</bdi>
                        <Icon name="ChevronRight" />
                      </button>
                    </th>
                    <td>
                      <span className={`tag ${item.cause}`}>{labels[findingOf(item)]}</span>
                      <ContextNotes item={item} />
                      {item.factor && (
                        <small>
                          {item.notes.includes("factor_hint") ? "Ratio hint · " : "B/A = "}
                          {ratio(item.factor)}
                        </small>
                      )}
                      {item.notes.includes("within_tolerance") && (
                        <small>Also within tolerance</small>
                      )}
                      {item.notes.includes("key_collision") ? (
                        <small>Key collision</small>
                      ) : item.notes.includes("within_key_offset") ? (
                        <small>Offset within key</small>
                      ) : item.notes.includes("repeated_key") ? (
                        <small>Repeated key</small>
                      ) : null}
                      {item.notes.includes("key_format") && item.cause !== "key_format" && (
                        <small>Keys reformatted</small>
                      )}
                    </td>
                    <td data-label="Amount A">{amount(item.amounts.a, s.scale)}</td>
                    <td data-label="Amount B">{amount(item.amounts.b, s.scale)}</td>
                    <td data-label="B − A">{amount(item.delta, s.scale, true)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pager page={entries} load={(start) => load(start, filter)} size={20} />
        </>
      )}
    </div>
  );
}
