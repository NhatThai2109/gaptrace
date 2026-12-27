import { Icon } from "./icons.js";
import { Badge, Dialog, sides } from "./common.js";
import type { Evidence, Fields, Item, Page, Pair, Profile, Summary } from "./protocol.js";

const labels = {
  matched: "Matched",
  changed: "Value changed",
  only_a: "Only in A",
  only_b: "Only in B",
  unexplained: "Unresolved",
};
const reasons = {
  matched: "The key and amount agree. Other columns were not compared.",
  changed: "The same key has different amounts. Check the source records for the reason.",
  only_a: "This key appears only in A. Check whether B should include it.",
  only_b: "This key appears only in B. Check whether A should include it.",
  unexplained:
    "This key appears more than once on at least one side. We kept the rows together. A repeated key alone cannot prove a duplicate.",
};

const digits = new Intl.NumberFormat("en-US");
function amount(value: bigint | null, scale: number, signed = false) {
  if (value === null) return "—";
  const sign = value < 0n ? "−" : signed && value > 0n ? "+" : "";
  const text = (value < 0n ? -value : value).toString().padStart(scale + 1, "0");
  const point = text.length - scale;
  return (
    sign + digits.format(BigInt(text.slice(0, point))) + (scale ? `.${text.slice(point)}` : "")
  );
}
// Make hidden formatting and padding inspectable without changing matching.
function visibleKey(key: string) {
  const hidden = /[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
  if (key.trim() === key && !/["\\]/.test(key) && !hidden.test(key)) return key;
  return JSON.stringify(key).replaceAll(new RegExp(hidden, "gu"), (ch) =>
    ch
      .split("")
      .map((unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`)
      .join(""),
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
  item,
  profiles,
  rows,
  load,
  close,
}: {
  item: Item;
  profiles: Pair<Profile>;
  rows: Page<Evidence>;
  load: (start: number) => void;
  close: () => void;
}) {
  return (
    <Dialog title="Row evidence" close={close}>
      <h3 className="key">
        <bdi>{visibleKey(item.key)}</bdi>
      </h3>
      <p>{reasons[item.cause]}</p>
      <p>Rows start at 1 after the header.</p>
      {rows.items.map(({ side, row, cells }) => (
        <div className={`record ${side}`} key={side + row}>
          <h3>{side.toUpperCase() + row}</h3>
          <dl>
            {profiles[side].headers.map((header, i) => (
              <div key={header}>
                <dt>
                  <bdi>{header}</bdi>
                </dt>
                <dd>
                  <bdi>{cells[i]}</bdi>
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
  if (!s.differences) return "All selected keys and amounts match.";
  return s.differences === 1
    ? "One key needs review."
    : `${s.differences.toLocaleString("en-US")} keys need review.`;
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
          Net is B minus A. Grouped gross adds the absolute differences by key. Located excludes
          unresolved groups. Explained counts only differences with a confirmed cause.
        </p>
        {s.unresolvedCount > 0 && (
          <p>Repeated keys stay unresolved. Review their source rows before drawing conclusions.</p>
        )}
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
      <table aria-label="Amounts by exact key">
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
                    aria-label={`Inspect ${key}`}
                    onClick={() => inspect(item)}
                  >
                    <bdi>{key}</bdi>
                    <Icon name="ChevronRight" />
                  </button>
                </th>
                <td>
                  <span className={`tag ${item.cause}`}>{labels[item.cause]}</span>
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
