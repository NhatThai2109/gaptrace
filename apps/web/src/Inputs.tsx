import { Icon } from "./icons.js";
import { useLayoutEffect, useRef, useState } from "react";
import { Badge, Dialog } from "./common.js";
import type { Pair, Side, Source } from "./protocol.js";

export type Selection = Pair<Source | null>;
export function nameOf(file: Source) {
  return typeof file.data === "string" ? "Pasted data" : file.data.name;
}

function Paper() {
  return (
    <svg className="paper" viewBox="0 0 92 76" fill="none" aria-hidden="true">
      <path
        d="M12 55h65"
        stroke="currentColor"
        opacity=".18"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <rect
        x="23"
        y="13"
        width="40"
        height="51"
        rx="6"
        fill="currentColor"
        opacity=".14"
        transform="rotate(-12 43 38)"
      />
      <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M33 7h22l13 13v35q0 6-6 6H33q-6 0-6-6V13q0-6 6-6Z" fill="white" />
        <path d="M55 7v9q0 4 4 4h9" fill="currentColor" fillOpacity=".12" />
        <path d="M36 26h22M36 34h22M36 42h22M36 50h22M42 26v24" strokeWidth="1.65" opacity=".75" />
        <path d="M17 15v8m-4-4h8m55 10v6m-3-3h6" opacity=".54" />
        <circle cx="64" cy="54" r="13" fill="currentColor" stroke="white" strokeWidth="2.5" />
        <path d="M64 60V48m-5 5 5-5 5 5" stroke="white" strokeWidth="2.3" />
      </g>
    </svg>
  );
}

function Paste({
  side,
  close,
  save,
}: {
  side: Side;
  close: () => void;
  save: (source: Source) => void;
}) {
  const [text, setText] = useState("");
  return (
    <Dialog title={`Paste data for ${side.toUpperCase()}`} close={close}>
      <label>
        Include the header row
        <textarea
          rows={8}
          value={text}
          spellCheck={false}
          autoComplete="off"
          placeholder="Paste cells, CSV or tab-separated text"
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="actions">
        <button type="button" className="plain" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!text.length}
          onClick={() => save({ data: text, delimiter: text.includes("\t") ? "tab" : "comma" })}
        >
          Use data
        </button>
      </div>
    </Dialog>
  );
}

function SourceControl({
  side,
  source,
  change,
}: {
  side: Side;
  source: Source | null;
  change: (source: Source | null) => void;
}) {
  const chooser = useRef<HTMLInputElement>(null);
  const fileAction = useRef<HTMLButtonElement>(null);
  const restore = useRef(false);
  useLayoutEffect(() => {
    if (restore.current) fileAction.current?.focus();
    restore.current = false;
  });
  const [drag, setDrag] = useState(false);
  const [paste, setPaste] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const letter = side.toUpperCase();
  const update = (next: Source | null) => {
    setInvalid(false);
    restore.current = Boolean(next) !== Boolean(source);
    change(next);
  };
  function pick(files: FileList | null) {
    const file = files?.[0];
    if (!file || files.length !== 1) {
      setInvalid(true);
      return;
    }
    update({ data: file, delimiter: /\.tsv$/i.test(file.name) ? "tab" : "comma" });
  }
  return (
    <section className={`source ${side}`} aria-label={`Source ${letter}`}>
      <div className="source-head">
        <h2>
          <Badge side={side} />
          {side === "a" ? "Original file" : "Comparison file"}
        </h2>
        <button
          type="button"
          className="plain"
          aria-label={`Paste data for ${letter}`}
          onClick={() => setPaste(true)}
        >
          <Icon name="ClipboardPaste" />
          Paste data
        </button>
      </div>
      <input
        type="file"
        hidden
        ref={chooser}
        aria-label={`Choose file ${letter}`}
        accept=".csv,.tsv,text/csv,text/tab-separated-values"
        onChange={(e) => {
          if (e.target.files?.length) pick(e.target.files);
          e.target.value = "";
        }}
      />
      {source ? (
        <div className="selected">
          <div className="file-info">
            <Icon name="FileSpreadsheet" />
            <bdi>{nameOf(source)}</bdi>
            <button
              type="button"
              className="icon"
              ref={fileAction}
              aria-label={`Remove file ${letter}`}
              onClick={() => update(null)}
            >
              <Icon name="X" />
            </button>
          </div>
          <label>
            Delimiter
            <select
              aria-label={`Delimiter ${letter}`}
              value={source.delimiter}
              onChange={(e) =>
                update({ ...source, delimiter: e.target.value === "comma" ? "comma" : "tab" })
              }
            >
              <option value="comma">Comma (CSV)</option>
              <option value="tab">Tab (TSV)</option>
            </select>
          </label>
          <button type="button" className="plain" onClick={() => chooser.current?.click()}>
            Replace file
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`drop${drag ? " dragging" : ""}`}
          onClick={() => chooser.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files);
          }}
          ref={fileAction}
          aria-label={`Browse for file ${letter}`}
        >
          <Paper />
          <span>
            Drop a file here or <strong>browse</strong>
          </span>
          <small>CSV or TSV, up to 64 MiB</small>
        </button>
      )}
      {invalid && <p role="alert">Drop a single file here.</p>}
      {paste && (
        <Paste
          side={side}
          close={() => setPaste(false)}
          save={(next) => {
            setPaste(false);
            update(next);
          }}
        />
      )}
    </section>
  );
}

function SampleChart() {
  return (
    <svg className="chart" viewBox="0 0 104 70" aria-hidden="true" fill="none">
      <g transform="rotate(-8 47 36)">
        <rect
          x="10"
          y="11"
          width="65"
          height="46"
          rx="6"
          fill="#C2D6FF"
          stroke="#83A9FA"
          strokeWidth="1.5"
        />
        <path
          d="M17 20h22M17 27h38M17 34h28M17 41h38"
          stroke="#6D98E9"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(6 59 40)">
        <rect
          x="28"
          y="12"
          width="65"
          height="49"
          rx="6"
          fill="white"
          stroke="#6592F8"
          strokeWidth="1.5"
        />
        <path d="M35 20h12M35 54h48" stroke="#B4C7E6" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M59 25v25" stroke="#BACAE2" />
        <path d="M59 30h21" stroke="#1FB79D" strokeWidth="7" />
        <path d="M38 42h21" stroke="#346AEE" strokeWidth="7" />
      </g>
      <path
        d="M89 2v7m-3.5-3.5h7M12 55v8m-4-4h8"
        stroke="#5689FA"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Inputs({
  sources,
  change,
  read,
  sample,
}: {
  sources: Selection;
  change: (next: Selection) => void;
  read: () => void;
  sample: () => void;
}) {
  return (
    <>
      <div className="sheet">
        <div className="sources">
          <SourceControl side="a" source={sources.a} change={(a) => change({ ...sources, a })} />
          <button
            type="button"
            className="icon swap"
            aria-label="Swap files"
            title="Swap files"
            disabled={!sources.a && !sources.b}
            onClick={() => change({ a: sources.b, b: sources.a })}
          >
            <Icon name="ArrowLeftRight" />
          </button>
          <SourceControl side="b" source={sources.b} change={(b) => change({ ...sources, b })} />
        </div>
        <div className="footer">
          <span className="note">
            <Icon name="LockKeyhole" />
            Your files stay on this device.
          </span>
          <button
            type="button"
            className="primary"
            disabled={!sources.a || !sources.b}
            onClick={read}
          >
            Review columns <Icon name="ArrowRight" />
          </button>
        </div>
      </div>
      <section className="sample">
        <SampleChart />
        <div>
          <h2>TradePulse promotion claims</h2>
          <p>Two reports, identical totals. Can you spot the missing claim?</p>
        </div>
        <button type="button" className="secondary" onClick={sample}>
          <Icon name="Play" />
          Try a sample
        </button>
      </section>
    </>
  );
}
