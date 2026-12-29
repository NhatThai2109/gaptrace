import { MaskColumns } from "./Masking.js";
import type { Mask } from "@gaptrace/reports";
import { ContextFields, contextError } from "./ContextFields.js";
import { Identity } from "./Identity.js";
import { Icon } from "./icons.js";
import { Badge, sides } from "./common.js";
import type { Choices, Preview, Fields, Pair, Profile } from "./protocol.js";

export function Review({
  choices,
  mask,
  setHidden,
  setChoices,
  preview,
  profiles,
  fields,
  names,
  change,
  back,
  compare,
}: {
  choices: Choices;
  mask: Mask;
  setHidden: (names: string[]) => void;
  setChoices: (value: Choices) => void;
  preview: Preview | undefined;
  profiles: Pair<Profile>;
  fields: Pair<Fields>;
  names: Pair<string>;
  change: (fields: Pair<Fields>) => void;
  back: () => void;
  compare: () => void;
}) {
  const error = contextError(fields);
  const valid =
    !error &&
    sides.every(
      (side) =>
        fields[side].key && fields[side].measure && fields[side].key !== fields[side].measure,
    );
  return (
    <div className="sheet">
      <div className="sources">
        {sides.map((side) => {
          const { headers, count } = profiles[side];
          const current = fields[side];
          const update = (value: Partial<Fields>) =>
            change({ ...fields, [side]: { ...current, ...value } });
          const letter = side.toUpperCase();
          return (
            <section className={`source mapping ${side}`} key={side}>
              <h2>
                <Badge side={side} />
                <bdi>{names[side]}</bdi>
              </h2>
              <p>
                {count.toLocaleString("en-US")} {count === 1 ? "row" : "rows"} · {headers.length}{" "}
                columns
              </p>
              {(["key", "measure"] as const).map((field) => {
                const name = field === "key" ? "Key" : "Amount";
                return (
                  <label key={field}>
                    {name} column
                    <select
                      aria-label={`${name} column ${letter}`}
                      value={current[field]}
                      onChange={(e) => update({ [field]: Number(e.target.value) })}
                    >
                      <option value={0}>Choose a column</option>
                      {headers.map((text, i) => (
                        <option key={text} value={i + 1}>
                          {i + 1}. {text}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
              {current.key !== 0 && current.key === current.measure && (
                <p role="alert">Choose different key and amount columns.</p>
              )}
              <label>
                Number format
                <select
                  aria-label={`Number format ${letter}`}
                  value={current.format}
                  onChange={(e) => update({ format: e.target.value as Fields["format"] })}
                >
                  <option value="auto">Auto-detect</option>
                  <option value="dot">1,234.56 (decimal point)</option>
                  <option value="comma">1.234,56 (decimal comma)</option>
                </select>
              </label>
            </section>
          );
        })}
      </div>
      <ContextFields {...{ choices, setChoices, profiles, fields, change, error }} />
      <MaskColumns {...{ mask, profiles, fields, setHidden }} />
      <Identity
        choices={choices}
        setChoices={setChoices}
        preview={preview}
        hasKeys={Boolean(fields.a.key && fields.b.key)}
      />
      <div className="tolerance">
        <div>
          <label htmlFor="tolerance">Rounding tolerance</label>
          <p id="tolerance-help">
            {choices.grain === "posting"
              ? "Use a decimal point, for example 0.01. Zero turns this rule off. Every difference stays visible."
              : "Only individual postings are checked for rounding."}
          </p>
        </div>
        <input
          id="tolerance"
          type="text"
          inputMode="decimal"
          aria-describedby="tolerance-help"
          autoComplete="off"
          disabled={choices.grain !== "posting"}
          value={choices.grain === "posting" ? choices.tolerance : "0"}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setChoices({ ...choices, tolerance: e.target.value })}
        />
      </div>
      <div className="footer review-footer">
        <button type="button" className="plain" onClick={back}>
          <Icon name="ArrowLeft" />
          Back to files
        </button>
        <button type="button" className="primary" disabled={!valid || !preview} onClick={compare}>
          Compare files <Icon name="ArrowRight" />
        </button>
      </div>
    </div>
  );
}
