import type { Mask } from "@gaptrace/reports";
import { useState } from "react";
import { maskFor } from "../../shared/compare.js";
import { Icon } from "./icons.js";
import type { Counts, Fields, Pair, Profile } from "./protocol.js";
import { labels } from "./waterfall.js";
import "./masking.css";

export function visibleProfiles(profiles: Pair<Profile>, mask: Mask) {
  if (!mask.hidden.size) return profiles;
  const safe = (profile: Profile) => ({
    ...profile,
    headers: profile.headers.map(
      (name, index) => `${index + 1}. ${mask.hidden.has(name) ? "Masked" : name}`,
    ),
  });
  return { a: safe(profiles.a), b: safe(profiles.b) };
}

export function MaskColumns({
  mask,
  profiles,
  fields,
  setHidden,
}: {
  mask: Mask;
  profiles: Pair<Profile>;
  fields: Pair<Fields>;
  setHidden: (names: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const columns = new Map<string, string>();
  for (const [i, name] of profiles.a.headers.entries()) columns.set(name, `A${i + 1}`);
  for (const [i, name] of profiles.b.headers.entries()) {
    const left = columns.get(name);
    const right = `B${i + 1}`;
    columns.set(name, left ? `${left} + ${right}` : right);
  }
  const { hidden } = mask;
  function toggle(header: string) {
    const next = new Set(hidden);
    const linked = maskFor(profiles, fields, [header]);
    for (const name of linked.hidden) {
      if (hidden.has(header)) next.delete(name);
      else next.add(name);
    }
    setHidden([...next]);
  }
  return (
    <section className="context">
      <button
        type="button"
        className="context-toggle"
        aria-label="Mask columns"
        aria-expanded={open}
        aria-controls="mask-fields"
        aria-describedby="mask-count"
        onClick={() => setOpen(!open)}
      >
        <Icon name="ChevronRight" />
        Mask columns
        <small id="mask-count">{hidden.size ? `${hidden.size} hidden` : "Optional"}</small>
      </button>
      <div id="mask-fields" hidden={!open}>
        {open && (
          <>
            <p>
              Hide values in previews, results and downloads. Matching headers and mapped fields are
              linked across both files.
            </p>
            <div className="mask-fields">
              {[...columns].map(([name, positions]) => (
                <label key={name}>
                  <input
                    type="checkbox"
                    aria-label={`Mask ${name} · ${positions}`}
                    checked={hidden.has(name)}
                    onChange={() => toggle(name)}
                  />
                  <bdi>{name}</bdi>
                  <small>{positions}</small>
                </label>
              ))}
            </div>
          </>
        )}
      </div>
      {(open || mask.measure) && (
        <p className="mask-note" role="status">
          <Icon name="LockKeyhole" />
          {mask.measure
            ? "Amounts hidden. Only counts will appear. Downloads and repair simulations are off."
            : hidden.size
              ? "Raw file downloads are off. Amounts, row numbers and unselected fields remain visible."
              : "Masking an amount limits the comparison to counts and turns off downloads."}
        </p>
      )}
    </section>
  );
}

export function CountsOnly({ counts, edit }: { counts: Counts; edit: () => void }) {
  return (
    <section className="sheet counts-only" aria-labelledby="masked-title">
      <div className="counts-head">
        <h2 id="masked-title">
          <Icon name="LockKeyhole" />
          Amounts hidden
        </h2>
        <button type="button" className="plain" onClick={edit}>
          <Icon name="Settings2" /> Edit columns
        </button>
      </div>
      <p>Row details, simulations and downloads could reveal amounts. These features are off.</p>
      <table aria-label="Comparison counts">
        <thead>
          <tr>
            <th scope="col">Finding</th>
            <th scope="col">Entries</th>
            <th scope="col">Rows</th>
          </tr>
        </thead>
        <tbody>
          {counts.groups.map(({ finding, count, rows }) => (
            <tr key={finding}>
              <th scope="row">{labels[finding]}</th>
              <td>{count}</td>
              <td>{rows}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Entries to review <strong>{counts.differences}</strong> · Unresolved groups{" "}
        <strong>{counts.unresolvedCount}</strong>
      </p>
    </section>
  );
}
