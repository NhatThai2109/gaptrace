import { useState } from "react";
import { Badge, sides } from "./common.js";
import { Icon } from "./icons.js";
import type { Choices, Fields, Pair, Profile } from "./protocol.js";

export function contextError(fields: Pair<Fields>) {
  for (const side of sides) {
    const { key, measure, date, category } = fields[side];
    const used = [key, measure, date, category].filter(Boolean);
    if ((date || category) && used.length !== new Set(used).size)
      return `Choose a different column for each field in file ${side.toUpperCase()}.`;
  }
  if (Boolean(fields.a.date) !== Boolean(fields.b.date))
    return "Select an event time in both files or clear both selections.";
  if (Boolean(fields.a.category) !== Boolean(fields.b.category))
    return "Select a category in both files or clear both selections.";
  return "";
}

const columns = [
  ["date", "Event time"],
  ["category", "Category"],
] as const;
const blank = { start: "", end: "" };
export function ContextFields({
  fields,
  profiles,
  choices,
  change,
  setChoices,
  error,
}: {
  fields: Pair<Fields>;
  profiles: Pair<Profile>;
  choices: Choices;
  change: (value: Pair<Fields>) => void;
  setChoices: (value: Choices) => void;
  error: string;
}) {
  const selected = columns.filter(([field]) => fields.a[field] || fields.b[field]);
  const [open, setOpen] = useState(Boolean(selected.length));
  const { windows, ...base } = choices;
  const active = Boolean(fields.a.date && fields.b.date && choices.grain === "posting");
  return (
    <section className="context">
      <button
        type="button"
        className="context-toggle"
        aria-expanded={open}
        aria-controls="context-fields"
        onClick={() => setOpen(!open)}
      >
        <Icon name="ChevronRight" />
        <span>Event time and category</span>
        <small>
          {error
            ? "Check columns"
            : selected.length
              ? selected.map(([, label]) => label).join(" · ")
              : "Optional"}
        </small>
      </button>
      <div hidden={!open} id="context-fields">
        <p>Choose equivalent columns in both files. Leave a field off to ignore it.</p>
        <div className="context-pair">
          {sides.map((side) => (
            <div key={side}>
              {columns.map(([field, title]) => (
                <label key={field}>
                  <Badge side={side} /> {title}
                  <select
                    aria-label={`${title} ${side.toUpperCase()}`}
                    value={fields[side][field]}
                    onChange={(e) => {
                      if (field === "date" && windows) setChoices(base);
                      change({
                        ...fields,
                        [side]: { ...fields[side], [field]: Number(e.target.value) },
                      });
                    }}
                  >
                    <option value={0}>Off</option>
                    {profiles[side].headers.map((text, i) => (
                      <option key={text} value={i + 1}>
                        {i + 1}. {text}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          ))}
        </div>
        {choices.grain === "aggregate" && (
          <p>
            Totals compare mapped fields. Time and category patterns require individual postings.
          </p>
        )}
        {active && (
          <>
            <label className="confirm-period">
              <input
                type="checkbox"
                checked={Boolean(windows)}
                aria-describedby="period-help"
                onChange={(e) =>
                  setChoices(e.target.checked ? { ...base, windows: { a: blank, b: blank } } : base)
                }
              />
              Use confirmed reporting windows
            </label>
            <p id="period-help">
              Both exports must use the same event field. Include seconds and a UTC offset, for
              example 2026-11-01T00:00:00+07:00. The start is included and the end is excluded.
            </p>
            {windows && (
              <div className="context-pair">
                {sides.map((side) => (
                  <div key={side}>
                    {(["start", "end"] as const).map((bound) => (
                      <label key={bound}>
                        <Badge side={side} /> Window {bound}
                        <input
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          aria-label={`Window ${bound} ${side.toUpperCase()}`}
                          placeholder={
                            bound === "start" ? "2026-11-01T00:00:00Z" : "2026-12-01T00:00:00Z"
                          }
                          value={windows[side][bound]}
                          onChange={(e) =>
                            setChoices({
                              ...base,
                              windows: {
                                ...windows,
                                [side]: { ...windows[side], [bound]: e.target.value },
                              },
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {error && (
        <p className="context-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
