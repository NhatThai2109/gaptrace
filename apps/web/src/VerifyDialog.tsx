import { useEffect, useRef, useState } from "react";
import { Dialog } from "./common.js";
import { Icon } from "./icons.js";
import type { Bundle, Outcome } from "./verify.js";
import VerificationWorker from "./verification-worker.ts?worker&inline";
import "./verify.css";

const labels = {
  certificate: "Certificate JSON",
  a: "Source A",
  b: "Source B",
  contract: "Contract",
};
type Slot = keyof typeof labels;
const slots = Object.keys(labels) as Slot[];
const advice = {
  ok: "The certificate matches your trusted SHA-256. The original files, row coverage and amounts check out.",
  no_anchor:
    "The files and amounts agree. Without a trusted SHA-256, a different balanced assignment could also pass.",
  anchor: "The certificate differs from your trusted SHA-256.",
  usage:
    "Include the original contract only if one was attached at export. Check that your SHA-256 has exactly 64 lowercase hex digits.",
  io: "Could not read or check the files. Reselect them and retry in a current browser.",
  limit:
    "Check v1 file and table limits. Each source needs 1–200,000 rows and at most 64 MiB. The certificate limit is 128 MiB and the contract limit is 1 MiB.",
  schema: "Choose an intact GapTrace v1 certificate in UTF-8 JSON.",
  contract: "The contract is empty or differs from the original file.",
  input: "The source bytes differ. Check the order of A and B and use the original files.",
  table: "A source does not match its declared table format.",
  number: "Check the mapped columns, keys and numeric formats in the original comparison.",
  coverage: "Row references or assignments are missing, repeated or out of order.",
  entry: "An entry amount differs from the sum of its referenced rows.",
  total: "The source totals, net gap or gross movement do not add up.",
};

function Verify({ close }: { close: () => void }) {
  const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
  const [expected, setExpected] = useState("");
  const [result, setResult] = useState<Outcome>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pickers = useRef<Partial<Record<Slot, HTMLInputElement | null>>>({});
  const worker = useRef<Worker | null>(null);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (result || error) notice.current?.focus();
  }, [result, error]);

  function clear() {
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
    setError("");
    setResult(undefined);
  }

  function select(key: Slot, list?: FileList) {
    clear();
    const next = { ...files };
    delete next[key];
    if (list?.length === 1 && list[0]) next[key] = list[0];
    else {
      const picker = pickers.current[key];
      if (picker) {
        picker.value = "";
        picker.focus();
      }
      if (list) setError(`Choose just one file for ${labels[key]}.`);
    }
    setFiles(next);
  }

  const { certificate, a, b, contract } = files;
  function run() {
    if (!certificate || !a || !b) return;
    clear();
    if (expected && !/^[0-9a-f]{64}$/.test(expected)) {
      setError("Enter 64 lowercase hex digits or leave the trusted SHA-256 blank.");
      return;
    }
    const request: Bundle = {
      certificate,
      a,
      b,
      ...(contract && { contract }),
      ...(expected && { expected }),
    };
    const failed = () => {
      clear();
      setResult({ result: "ERROR", reason: "io" });
    };
    try {
      const active = new VerificationWorker({ name: "gaptrace-verification" });
      worker.current = active;
      active.onerror = active.onmessageerror = () => {
        if (worker.current === active) failed();
      };
      active.onmessage = ({ data }: MessageEvent<Outcome>) => {
        if (worker.current !== active) return;
        clear();
        setResult(data);
      };
      setBusy(true);
      active.postMessage(request);
    } catch {
      failed();
    }
  }

  return (
    <Dialog title="Verify certificate" close={close}>
      <div className="verify">
        <p>
          Drop each original file in its row or select it from your device. Files stay in this tab.
        </p>
        <div className="verify-files">
          {slots.map((key) => {
            const file = files[key];
            const name = labels[key];
            return (
              <div className="verify-row" key={key}>
                <label className="verify-file">
                  <span>
                    {name}
                    {key === "contract" && <small>If attached</small>}
                  </span>
                  <span className="verify-choice">
                    <Icon name={file ? "FileSpreadsheet" : "Download"} />
                    <bdi>{file?.name ?? "Choose file"}</bdi>
                  </span>
                  <input
                    aria-label={name}
                    type="file"
                    ref={(node) => {
                      pickers.current[key] = node;
                    }}
                    onChange={(event) => {
                      const input = event.currentTarget;
                      if (input.files?.length) select(key, input.files);
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const dropped = event.dataTransfer.files;
                      if (dropped.length === 1) event.currentTarget.files = dropped;
                      select(key, dropped);
                    }}
                  />
                </label>
                {file && (
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Remove ${key === "contract" ? "contract" : name}`}
                    onClick={() => select(key)}
                  >
                    <Icon name="X" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <label htmlFor="trusted">
          Trusted SHA-256 <small>Optional</small>
        </label>
        <textarea
          id="trusted"
          aria-label="Trusted SHA-256"
          rows={2}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby="trust-help"
          value={expected}
          placeholder="64 lowercase hex digits"
          onChange={(event) => {
            clear();
            setExpected(event.currentTarget.value);
          }}
        />
        <p id="trust-help">
          Use a certificate digest you kept separately. Leave blank for a consistency check only.
        </p>
        <div className="verify-actions">
          <span>
            Browser check <small>TypeScript</small>
          </span>
          {busy ? (
            <button type="button" className="secondary" onClick={clear}>
              Cancel check
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={run}
              disabled={!certificate || !a || !b}
            >
              Check locally
            </button>
          )}
        </div>
        {busy && <p role="status">Checking files and row assignments…</p>}
        {(result || error) && (
          <div
            ref={notice}
            tabIndex={-1}
            className="verify-outcome"
            data-result={result?.result}
            role={
              error || result?.result === "INVALID" || result?.result === "ERROR"
                ? "alert"
                : "status"
            }
          >
            {result ? (
              <>
                <strong>{result.result}</strong>
                <p>{advice[result.reason]}</p>
              </>
            ) : (
              error
            )}
          </div>
        )}
        <p className="verify-scope">
          For an independent check, run <code>gaptrace-verify</code> with Python. Neither check
          approves matches, causes or policy.
        </p>
      </div>
    </Dialog>
  );
}

export function VerifyButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="plain verify-open"
        aria-label="Verify certificate"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="ShieldCheck" />
        <span>
          Verify<span> certificate</span>
        </span>
      </button>
      {open && <Verify close={() => setOpen(false)} />}
    </>
  );
}
