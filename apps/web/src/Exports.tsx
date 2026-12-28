import type { Format } from "@gaptrace/reports";
import { Dialog } from "./common.js";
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
    help: "Compare with the CLI using row numbers, without keys.",
  },
} satisfies Record<Format, { name: string; ext: string; file: string; help: string }>;

export type ExportState = { pending?: Format; saved?: Format; failed?: boolean };

export function saveReport(file: Blob | null, format: Format): ExportState {
  if (!file) return { failed: true };
  try {
    const link = document.createElement("a");
    link.download = choices[format].file;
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
  rows,
  request,
  close,
}: {
  state: ExportState;
  rows: number;
  request: (format: Format) => void;
  close: () => void;
}) {
  return (
    <Dialog title="Export results" close={close}>
      <div className="export-panel">
        <p>
          All {rows.toLocaleString("en-US")} source rows are included, even when the view is
          filtered.
        </p>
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
                  <small id={`about-${format}`}>{help}</small>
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
        <div className="export-privacy">
          <Icon name="LockKeyhole" />
          <p>
            Markdown and CSV include original keys. Check for sensitive information before sharing.
          </p>
        </div>
        <p role="status">
          {state.pending
            ? "Preparing your file…"
            : state.saved
              ? `Download requested for ${choices[state.saved].file}.`
              : ""}
        </p>
        {state.failed && (
          <p role="alert">Could not prepare the file. Retry or choose a smaller comparison.</p>
        )}
      </div>
    </Dialog>
  );
}
