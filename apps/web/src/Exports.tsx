import type { Format, Mask } from "@gaptrace/reports";
import { useRef, useState } from "react";
import { MAX_CONTRACT_BYTES } from "../../shared/compare.js";
import type { ExportFormat, Pair } from "./protocol.js";
import { Dialog, sides } from "./common.js";
import { Icon } from "./icons.js";

const choices = {
  markdown: {
    name: "Markdown report",
    ext: "MD",
    file: "gaptrace-report.md",
    help: "Read the totals, findings and source keys.",
  },
  csv: {
    name: "Evidence CSV",
    ext: "CSV",
    file: "gaptrace-evidence.csv",
    help: "Review each key, amount and signed contribution.",
  },
  json: {
    name: "Ledger JSON",
    ext: "JSON",
    file: "gaptrace-ledger.json",
    help: "Compare with the CLI by row number. Keys omitted.",
  },
} satisfies Record<Format, { name: string; ext: string; file: string; help: string }>;

export type ExportState = { pending?: ExportFormat; saved?: ExportFormat; failed?: boolean };

function filename(format: ExportFormat) {
  if (format === "certificate") return "certificate.json";
  if (format === "source-a" || format === "source-b") return `gaptrace-${format.at(-1)}.txt`;
  return choices[format].file;
}

export function saveReport(file: Blob | null, format: ExportFormat): ExportState {
  if (!file) return { failed: true };
  try {
    const link = document.createElement("a");
    link.download = filename(format);
    const url = URL.createObjectURL(file);
    try {
      link.href = url;
      link.click();
      return { saved: format };
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } catch {
    return { failed: true };
  }
}

export function Exports({
  state,
  mask,
  rows,
  request,
  textSources,
  clearStatus,
  close,
}: {
  state: ExportState;
  mask: Mask;
  rows: number;
  request: (format: ExportFormat, contract?: File) => void;
  textSources: Pair<boolean>;
  clearStatus: () => void;
  close: () => void;
}) {
  const [contract, setContract] = useState<File>();
  const picker = useRef<HTMLInputElement>(null);
  const invalid = !!contract && (!contract.size || contract.size > MAX_CONTRACT_BYTES);
  function choose(file?: File) {
    clearStatus();
    setContract(file);
  }
  return (
    <Dialog title="Export results" close={close}>
      <div className="export-panel">
        <p>Includes all {rows.toLocaleString("en-US")} source rows, even when filtered.</p>
        <div className="downloads">
          {(Object.keys(choices) as Format[]).map((format) => {
            const { name, ext, help } = choices[format];
            return (
              <button
                key={format}
                type="button"
                aria-label={name}
                aria-describedby={`about-${format}`}
                aria-disabled={!!state.pending}
                onClick={() => {
                  if (!state.pending) request(format);
                }}
              >
                <span aria-hidden="true" className={`extension ${format}`}>
                  {ext}
                </span>
                <span>
                  {name}
                  <small id={`about-${format}`}>
                    {mask.key && format !== "json"
                      ? "Includes amounts and row numbers. Keys hidden."
                      : help}
                  </small>
                </span>
                {state.pending === format ? (
                  <Icon name="LoaderCircle" className="spin" />
                ) : (
                  <Icon name="Download" />
                )}
              </button>
            );
          })}
        </div>
        <details className="certificate">
          <summary>Reconciliation certificate</summary>
          <p>Unsigned JSON v1 includes file hashes, amounts and row positions. Keep it private.</p>
          {!mask.hidden.size && (textSources.a || textSources.b) && (
            <div className="source-copies">
              <p>
                Keep exact input text for later checks. It contains raw cells. Open as plain text
                only.
              </p>
              {sides.map(
                (side) =>
                  textSources[side] && (
                    <button
                      type="button"
                      className="plain"
                      key={side}
                      aria-disabled={!!state.pending}
                      onClick={() => {
                        if (!state.pending) request(`source-${side}`);
                      }}
                    >
                      <Icon name="Download" /> Save source {side.toUpperCase()}
                    </button>
                  ),
              )}
            </div>
          )}
          <h3 className="contract-heading">Optional contract</h3>
          <p id="contract-info">Up to 1 MiB. Only the hash is saved. No rules are applied.</p>
          <div className="contract-picker">
            <input
              ref={picker}
              type="file"
              aria-label="Contract file"
              aria-describedby="contract-info"
              disabled={!!state.pending}
              onChange={(event) => choose(event.target.files?.[0])}
            />
            {contract && (
              <button
                type="button"
                className="plain"
                disabled={!!state.pending}
                onClick={() => {
                  if (!picker.current) return;
                  picker.current.value = "";
                  picker.current.focus();
                  choose();
                }}
              >
                Remove contract
              </button>
            )}
          </div>
          {invalid && (
            <p role="alert">Remove this contract and choose a nonempty file up to 1 MiB.</p>
          )}
          <button
            type="button"
            className="primary"
            disabled={invalid}
            aria-disabled={invalid || !!state.pending}
            onClick={() => {
              if (!state.pending && !invalid) request("certificate", contract);
            }}
          >
            <Icon name={state.pending === "certificate" ? "LoaderCircle" : "Download"} />
            Download certificate
          </button>
        </details>
        <div className="export-privacy">
          <Icon name="LockKeyhole" />
          <p>
            {mask.hidden.size
              ? `Raw source downloads are off. ${mask.key ? "Keys are hidden." : "Markdown and CSV include keys."} Amounts and row numbers remain visible.`
              : "Markdown and CSV include original keys. Check them before sharing."}
          </p>
        </div>
        <p role="status">
          {state.pending
            ? "Preparing your file…"
            : state.saved
              ? `Download requested for ${filename(state.saved)}.`
              : ""}
        </p>
        {state.failed && (
          <p role="alert">Could not prepare the file. Retry or choose a smaller comparison.</p>
        )}
      </div>
    </Dialog>
  );
}
