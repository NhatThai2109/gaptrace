import { Badge } from "./common.js";
import { Icon } from "./icons.js";
import type { Fields, Pair, Profile, Summary } from "./protocol.js";
import { amount, labels, waterfall, type Finding, type Step } from "./waterfall.js";

function Bar({ step, position }: { step: Step; position: (value: bigint) => number }) {
  const start = position(step.from);
  const end = position(step.to);
  const incoming = `${step.side === "b" ? end : start}%`;
  const zero = `${position(0n)}%`;
  const kind =
    step.from === step.to ? "zero" : step.side ? "total" : step.to > step.from ? "gain" : "loss";
  // Keep the underlying data entirely in the table. Inline SVG uses the
  // same scale for all rows, with connectors ending at the running balance.
  return (
    <svg aria-hidden="true" data-bar={kind} width="100%" height="100%">
      <line x1={zero} x2={zero} y1="0" y2="100%" className="axis" />
      {step.side !== "a" && (
        <line x1={incoming} x2={incoming} y1="0" y2="50%" className="connector" />
      )}
      {step.side !== "b" && (
        <line x1={`${end}%`} x2={`${end}%`} y1="50%" y2="100%" className="connector" />
      )}
      {kind === "zero" ? (
        <circle
          cx={`${end}%`}
          cy="50%"
          r="4"
          stroke="currentColor"
          strokeWidth="2.5"
          fill="white"
        />
      ) : (
        <rect
          x={`${Math.min(start, end)}%`}
          y="50%"
          transform="translate(0 -9)"
          rx="3"
          height="18"
          width={`${Math.abs(end - start)}%`}
          stroke="currentColor"
          strokeWidth="1"
          fill="currentColor"
        />
      )}
      {kind !== "zero" && Math.abs(end - start) < 1 && (
        <line
          x1={`${end}%`}
          x2={`${end}%`}
          y1="50%"
          y2="50%"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="5"
        />
      )}
    </svg>
  );
}
const counts = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export function Bridge({
  s,
  fields,
  profiles,
  names,
  select,
  edit,
}: {
  s: Summary;
  fields: Pair<Fields>;
  profiles: Pair<Profile>;
  names: Pair<string>;
  select: (finding: Finding) => void;
  edit: () => void;
}) {
  const { steps, position } = waterfall(s.totals.a, s.groups);
  const matched = s.groups.find((g) => g.finding === "matched");
  function source(side: "a" | "b") {
    const { headers, count } = profiles[side];
    const field = fields[side];
    return (
      <div className={`source-total ${side}`}>
        <Badge side={side} />
        <div>
          <bdi>{names[side]}</bdi>
          <small>
            {counts(count, "row", "rows")} · <bdi>{headers[field.key - 1]}</bdi> /{" "}
            <bdi>{headers[field.measure - 1]}</bdi>
            {field.date > 0 && (
              <>
                {" "}
                · Time <bdi>{headers[field.date - 1]}</bdi>
              </>
            )}
            {field.category > 0 && (
              <>
                {" "}
                · Category <bdi>{headers[field.category - 1]}</bdi>
              </>
            )}
          </small>
        </div>
      </div>
    );
  }
  return (
    <section className="bridge" aria-labelledby="waterfall-title">
      <div className="toolbar">
        <h2 id="waterfall-title">Reconciliation waterfall</h2>
        <button type="button" className="plain" onClick={edit}>
          <Icon name="Settings2" />
          Edit columns
        </button>
      </div>
      <p id="bridge-help">
        Start at A and add each change to reach B. Select a finding to inspect its entries.
      </p>
      <table className="waterfall" aria-labelledby="waterfall-title" aria-describedby="bridge-help">
        <thead>
          <tr>
            <th scope="col">Finding</th>
            <th scope="col">Movement</th>
            <th scope="col">Change</th>
            <th scope="col">Gross</th>
            <th scope="col">Balance</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((step) => {
            const { side, group, to } = step;
            const tone =
              side || (group?.net === 0n ? "flat" : (group?.net ?? 0n) > 0n ? "up" : "down");
            return (
              <tr key={side ?? group?.finding} className={tone}>
                <th scope="row">
                  {side && source(side)}
                  {group && (
                    <>
                      <button
                        type="button"
                        className="plain cause-link"
                        aria-controls="entries"
                        aria-label={`Show ${labels[group.finding]} entries`}
                        onClick={() => select(group.finding)}
                      >
                        {labels[group.finding]}
                        <Icon name="ChevronRight" />
                      </button>
                      <small>
                        {counts(group.count, "entry", "entries")} ·{" "}
                        {counts(group.rows, "row", "rows")}
                      </small>
                    </>
                  )}
                </th>
                <td className="track">
                  <span className="visually-hidden">
                    {side
                      ? "Total"
                      : tone === "flat"
                        ? "No net change"
                        : tone === "up"
                          ? "Increase"
                          : "Decrease"}
                  </span>
                  <Bar step={step} position={position} />
                </td>
                <td data-number="Change">{group ? amount(group.net, s.scale, true) : "—"}</td>
                <td data-number="Gross">{group ? amount(group.gross, s.scale) : "—"}</td>
                <td data-number="Balance">{amount(to, s.scale)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {matched && (
        <button
          type="button"
          className="plain matched-link"
          aria-controls="entries"
          onClick={() => select("matched")}
        >
          {counts(matched.count, "matched entry", "matched entries")} ·{" "}
          {counts(matched.rows, "source row", "source rows")}
          <Icon name="ChevronRight" />
        </button>
      )}
    </section>
  );
}
