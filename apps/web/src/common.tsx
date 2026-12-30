import { Icon } from "./icons.js";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Side } from "./protocol.js";

export const sides = ["a", "b"] as const;
export function Badge({ side }: { side: Side }) {
  return <span className={`badge ${side}`}>{side.toUpperCase()}</span>;
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label="Close" onClick={close}>
          <Icon name="X" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Guide({ close }: { close: () => void }) {
  return (
    <Dialog title="How it works" close={close}>
      <div className="guide">
        <h3>1. Add two tables</h3>
        <p>
          Use UTF-8 CSV or TSV files with headers, or paste spreadsheet cells. Each source can have
          up to 64 MiB, 200,000 data rows and 512 columns. Large tables may exceed your device’s
          memory.
        </p>
        <h3>2. Check your columns</h3>
        <p>
          Choose one key and one amount per side. Check that the periods and units agree. Keys start
          in raw mode. Preview any changes before comparing. A key collision keeps all affected rows
          together. To check event times or categories, map the same field in both files. Confirm
          reporting windows only when you know the periods used for both exports.
        </p>
        <h3>3. Inspect differences</h3>
        <p>
          Individual postings pair common rows first. A surplus needs an identical paired row in the
          same file, including every column, to qualify as a copy. Use totals by key for multiple
          legitimate lines. The waterfall adds each signed change to A. Gross counts offsets across
          separate entries. Opposite amounts can cancel inside one group. Select a finding to narrow
          the key list, then a key to see the original rows.
        </p>
        <h3>4. Export the full comparison</h3>
        <p>
          Select Export results to save the complete ledger, including matches. Markdown and CSV
          include original keys unless you mask them. Masking an amount limits results to counts and
          disables downloads. Ledger JSON omits keys and uses integer amounts with a shared scale.
          Open Reconciliation certificate to save file hashes and row assignments. Keep the
          originals and record the certificate’s SHA-256 separately. The certificate is unsigned.
        </p>
        <h3>Your files stay here</h3>
        <p>
          This page runs in your browser. There are no uploads or saved comparisons. Start over or
          close the tab to clear the worksheet. Files you downloaded remain on your device.
        </p>
      </div>
    </Dialog>
  );
}
