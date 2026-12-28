import { ContextEvidence, ContextNotes } from "./ContextEvidence.js";
import { visibleKey, describeChoices } from "./Identity.js";
import { Icon } from "./icons.js";
import { Badge, Dialog, sides } from "./common.js";
import type { Evidence, Fields, Item, Page, Pair, Profile, Summary } from "./protocol.js";

const labels = {
  duplicate: "Duplicate copy",
  key_format: "Key formatting",
  matched: "Matched",
  date_cutoff: "Reporting cutoff",
  category_filter: "Absent category",
  sign: "Opposite signs",
  factor: "Constant factor",
  rounding: "Possible rounding",
  changed: "Value changed",
  only_a: "Only in A",
  only_b: "Only in B",
  unexplained: "Unresolved",
};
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
  only_a: "This posting has no counterpart in B. Check whether B should include it.",
  only_b: "This posting has no counterpart in A. Check whether A should include it.",
  unexplained:
    "These rows have no unambiguous posting assignment. Keep them together until you can confirm their identity.",
};

const digits = new Intl.NumberFormat("en-US");
function ratio({ numerator, denominator }: NonNullable<Item["factor"]>) {
  return denominator === 1n ? String(numerator) : `${numerator}/${denominator}`;
}

function amount(value: bigint | null, scale: number, signed = false) {
  if (value === null) return "—";
  const sign = value < 0n ? "−" : signed && value > 0n ? "+" : "";
  const text = (value < 0n ? -value : value).toString().padStart(scale + 1, "0");
  const point = text.length - scale;
  return (
    sign + digits.format(BigInt(text.slice(0, point))) + (scale ? `.${text.slice(point)}` : "")
  );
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
  const { factor, delta } = item;
  const within = item.notes.includes("within_tolerance");
  return (
    <Dialog title="Row evidence" close={close}>
      <h3 className="key">
        <bdi>{visibleKey(item.key)}</bdi>
      </h3>
      {!item.notes.includes("context_conflict") && (
        <p>
          {item.notes.includes("key_collision")
            ? "Distinct raw keys in the same source collapsed into this key. No rows were paired."
            : item.notes.includes("within_key_offset")
              ? "The group totals agree but the underlying amounts differ. No item-level result can be inferred."
              : item.cause === "date_cutoff" && item.shift
                ? "Event times differ by a constant offset. Both amounts agree."
                : item.cause === "unexplained" && item.notes.includes("metadata_mismatch")
                  ? "The amounts agree, but the mapped fields do not fully reconcile."
                  : reasons[item.cause]}
        </p>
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
      {rows.items.map(({ side, row, cells }) => (
        <div className={`record ${side}`} key={side + row}>
          <h3>{side.toUpperCase() + row}</h3>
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
  filtered,
  load,
}: {
  summary: Summary;
  entries: Page<Item>;
  profiles: Pair<Profile>;
  names: Pair<string>;
  fields: Pair<Fields>;
  edit: () => void;
  inspect: (item: Item) => void;
  filtered: boolean;
  load: (start: number, filtered: boolean) => void;
}) {
  return (
    <div className="sheet results">
      <div className={`finding${s.differences ? "" : " clean"}`}>
        {s.differences ? <Icon name="AlertTriangle" /> : <Icon name="CheckCircle2" />}
        <h2>{finding(s)}</h2>
      </div>
      <div className="reports">
        {sides.map((side) => (
          <div key={side} className={`report ${side}`}>
            <h3>
              <Badge side={side} />
              <bdi>{names[side]}</bdi>
            </h3>
            <strong>{amount(s.totals[side], s.scale)}</strong>
            <p>
              {profiles[side].count.toLocaleString("en-US")}{" "}
              {profiles[side].count === 1 ? "row" : "rows"} ·{" "}
              <bdi>{profiles[side].headers[fields[side].key - 1]}</bdi> /{" "}
              <bdi>{profiles[side].headers[fields[side].measure - 1]}</bdi>
              {fields[side].date > 0 && (
                <>
                  {" "}
                  · Time <bdi>{profiles[side].headers[fields[side].date - 1]}</bdi>
                </>
              )}
              {fields[side].category > 0 && (
                <>
                  {" "}
                  · Category <bdi>{profiles[side].headers[fields[side].category - 1]}</bdi>
                </>
              )}
            </p>
          </div>
        ))}
      </div>
      <dl className="metrics">
        {[
          ["Net difference", amount(s.gap, s.scale, true)],
          ["Grouped gross", amount(s.gross, s.scale)],
          ["Located", amount(s.located, s.scale)],
          ["Explained", amount(s.explained, s.scale)],
          ["Unresolved groups", String(s.unresolvedCount)],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="explanation">
        <p>
          Net is B minus A. Grouped gross adds the absolute differences per entry. Located excludes
          unresolved groups. Explained counts only supported patterns.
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
            Priority for changed pairs · Opposite signs → Constant factor → Possible rounding →
            Value changed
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
        <h2>Key breakdown</h2>
        <button type="button" className="plain" onClick={edit}>
          <Icon name="Settings2" />
          Edit columns
        </button>
      </div>
      <div className="filter">
        <label>
          <input
            type="checkbox"
            checked={filtered}
            disabled={!s.differences}
            onChange={(e) => load(0, e.target.checked)}
          />
          Needs review only ({s.differences})
        </label>
        <span>Select a key to inspect rows</span>
      </div>
      <table aria-label="Amounts by comparison entry">
        <thead>
          <tr>
            <th scope="col">Key</th>
            <th scope="col">Finding</th>
            <th scope="col">Amount A</th>
            <th scope="col">Amount B</th>
            <th scope="col">B − A</th>
          </tr>
        </thead>
        <tbody>
          {entries.items.map((item) => {
            const key = visibleKey(item.key);
            return (
              <tr key={item.id}>
                <th scope="row">
                  <button
                    type="button"
                    className="plain key"
                    aria-label={`Inspect ${key}${item.notes.includes("repeated_key") ? `, entry ${item.id}` : ""}`}
                    onClick={() => inspect(item)}
                  >
                    <bdi>{key}</bdi>
                    <Icon name="ChevronRight" />
                  </button>
                </th>
                <td>
                  <span className={`tag ${item.cause}`}>
                    {item.cause === "date_cutoff" && item.shift ? "Time shift" : labels[item.cause]}
                  </span>
                  <ContextNotes item={item} />
                  {item.factor && (
                    <small>
                      {item.notes.includes("factor_hint") ? "Ratio hint · " : "B/A = "}
                      {ratio(item.factor)}
                    </small>
                  )}
                  {item.notes.includes("within_tolerance") && <small>Also within tolerance</small>}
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
      <Pager page={entries} load={(start) => load(start, filtered)} size={20} />
    </div>
  );
}
