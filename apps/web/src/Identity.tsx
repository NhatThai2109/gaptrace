import type { Choices, Preview } from "./protocol.js";

const transforms = [
  ["trim", "Trim spaces and tabs"],
  ["nfc", "Unicode NFC"],
  ["asciiCase", "Ignore ASCII case"],
  ["leadingZeros", "Remove leading zeros"],
] as const;

export function describeChoices({ grain, normalize }: Choices) {
  const enabled = transforms.filter(([rule]) => normalize[rule]).map(([, label]) => label);
  return [
    grain === "posting" ? "Individual postings" : "Totals by key",
    ...(enabled.length ? enabled : ["Raw keys"]),
  ].join(" · ");
}

export function Identity({
  choices,
  setChoices,
  preview,
  hasKeys,
}: {
  choices: Choices;
  setChoices: (value: Choices) => void;
  preview: Preview | undefined;
  hasKeys: boolean;
}) {
  const { grain, normalize } = choices;
  const raw = !Object.values(normalize).some(Boolean);
  return (
    <section className="identity" aria-label="Matching settings">
      <fieldset>
        <legend>Compare by</legend>
        <div className="modes">
          {(["posting", "aggregate"] as const).map((mode) => (
            <label key={mode}>
              <input
                type="radio"
                name="grain"
                checked={grain === mode}
                onChange={() => setChoices({ ...choices, grain: mode })}
              />
              <span>
                {mode === "posting" ? "Individual postings" : "Totals by key"}
                <small>
                  {mode === "posting"
                    ? "Check for identical extra copies."
                    : "Group multiple valid lines under one key."}
                </small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Key matching</legend>
        <p>
          Choose transformations for both files. They run in the order shown. Original cells stay
          intact.
        </p>
        <div className="transforms">
          {transforms.map(([rule, label]) => (
            <label key={rule}>
              <input
                type="checkbox"
                checked={normalize[rule] ?? false}
                onChange={(e) =>
                  setChoices({ ...choices, normalize: { ...normalize, [rule]: e.target.checked } })
                }
              />
              {label}
            </label>
          ))}
          <button
            type="button"
            className="plain"
            disabled={raw}
            onClick={() => setChoices({ ...choices, normalize: {} })}
          >
            Use raw keys
          </button>
        </div>
      </fieldset>
      <div className="preview" aria-live="polite">
        {!hasKeys ? (
          <p>Choose a key on both sides to see a preview.</p>
        ) : !preview ? (
          <p>Checking keys…</p>
        ) : (
          <>
            <div className="preview-counts">
              <strong>{raw ? "Raw keys" : "Preview"}</strong>
              <span>
                {preview.changedCount} {preview.changedCount === 1 ? "row changes" : "rows change"}
              </span>
              <span>
                {preview.repeatedCount} non-unique {preview.repeatedCount === 1 ? "key" : "keys"}
              </span>
              <span>
                {preview.collisionCount} key{" "}
                {preview.collisionCount === 1 ? "collision" : "collisions"}
              </span>
            </div>
            {preview.nfcRisk && (
              <p>Unicode NFC would merge distinct keys in the same file. That rule is off.</p>
            )}
            {preview.collisionCount > 0 && (
              <p>
                Distinct keys in one file would merge. Every row in each collision will stay
                together for review.
              </p>
            )}
            {preview.examples.length > 0 && (
              <ul aria-label="Key preview examples">
                {preview.examples.map(({ raw, effective, side, collision }) => (
                  <li key={JSON.stringify([side, raw])}>
                    <strong>{side.toUpperCase()}</strong> <bdi>{visibleKey(raw)}</bdi> →{" "}
                    <bdi>{visibleKey(effective)}</bdi>
                    {collision && <span>Collision</span>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
// Make hidden formatting and padding inspectable without changing matching.
export function visibleKey(key: string) {
  const hidden =
    key.normalize("NFC") !== key
      ? /[^\x20-\x7e]/u
      : /[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
  if (key.trim() === key && !/["\\]/.test(key) && !hidden.test(key)) return key;
  return JSON.stringify(key).replaceAll(new RegExp(hidden, "gu"), (ch) =>
    ch
      .split("")
      .map((unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`)
      .join(""),
  );
}
