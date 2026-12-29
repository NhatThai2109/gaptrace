import { maskFor } from "../../shared/compare.js";
import { CountsOnly, visibleProfiles } from "./Masking.js";
import type { Filter } from "./waterfall.js";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./worksheet.css";
import { Icon } from "./icons.js";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import sampleA from "../../../fixtures/understand/offset/a.csv?raw";
import sampleB from "../../../fixtures/understand/offset/b.csv?raw";
import { Exports, saveReport, type ExportState } from "./Exports.js";
import { Guide } from "./common.js";
import { Inputs, nameOf, type Selection } from "./Inputs.js";
import mark from "./mark.svg";
import type {
  Command,
  Counts,
  Choices,
  Preview,
  Evidence,
  Fields,
  Item,
  Page,
  Pair,
  Profile,
  Reply,
  Source,
  Summary,
} from "./protocol.js";
import { Results, RowEvidence } from "./Results.js";
import { VerifyButton } from "./VerifyDialog.js";
import { Repairs, type RepairState } from "./Repairs.js";
import type { RepairAction } from "./repair-session.js";
import { Review } from "./Review.js";
import ComparisonWorker from "./worker.ts?worker&inline";

const titles = {
  files: "Compare two files",
  review: "Review columns",
  result: "Comparison results",
  reading: "Reading files",
  comparing: "Comparing rows",
};
type Stage = keyof typeof titles;
const sampleFields: Fields = { key: 1, measure: 2, date: 0, category: 0, format: "auto" };
const defaults: Choices = { grain: "posting", normalize: {}, tolerance: "0" };
const empty: Selection = { a: null, b: null };

function Worksheet() {
  const [sources, setSources] = useState<Selection>(empty);
  const [stage, setStage] = useState<Stage>("files");
  const [error, setError] = useState("");
  const [guide, setGuide] = useState(false);
  const [ready, setReady] = useState(false);
  const [profiles, setProfiles] = useState<Pair<Profile>>();
  const [fields, setFields] = useState<Pair<Fields>>();
  const [choices, setChoices] = useState<Choices>(defaults);
  const [preview, setPreview] = useState<Preview>();
  const [hidden, setHidden] = useState<string[]>([]);
  const [counts, setCounts] = useState<Counts>();
  const [summary, setSummary] = useState<Summary>();
  const [entries, setEntries] = useState<Page<Item>>();
  const [filter, setFilter] = useState<Filter>("all");
  const [cancelled, setCancelled] = useState(false);
  const [exports, setExports] = useState<ExportState>();
  const [repairs, setRepairs] = useState<RepairState>();
  const repairRequest = useRef(0);
  const exportRequest = useRef(0);
  const entryRequest = useRef(0);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const rowRequest = useRef(0);
  const [detail, setDetail] = useState<{ item: Item; rows: Page<Evidence> }>();
  const [session, setSession] = useState(0);
  const worker = useRef<Worker | null>(null);
  const sample = useRef(false);
  const requested = useRef<Item | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stage !== "files" || session > 0) title.current?.focus();
  }, [stage, session]);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);

  const clearResult = useCallback(() => {
    requested.current = null;
    setDetail(undefined);
    setSummary(undefined);
    setCounts(undefined);
    repairRequest.current++;
    setRepairs(undefined);
    exportRequest.current++;
    setExports(undefined);
    setEntries(undefined);
    setFilter("all");
    setLoadingEntries(false);
    entryRequest.current++;
    rowRequest.current++;
  }, []);
  function reset(next: Selection = empty, wasCancelled = false) {
    setCancelled(wasCancelled);
    worker.current?.terminate();
    worker.current = null;
    setReady(false);
    setSession((n) => n + 1);
    setSources(next);
    sample.current = false;
    setChoices(defaults);
    if (next === empty) setHidden([]);
    setPreview(undefined);
    setProfiles(undefined);
    setFields(undefined);
    setError("");
    clearResult();
    setStage("files");
  }
  const fail = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    setReady(false);
    setStage("files");
    setSources(empty);
    setFields(undefined);
    setProfiles(undefined);
    sample.current = false;
    setChoices(defaults);
    setHidden([]);
    setPreview(undefined);
    clearResult();
    setCancelled(false);
    setError("The local worker stopped. Start over to retry in a current browser.");
  }, [clearResult]);
  const send = useCallback(
    (command: Command) => {
      try {
        if (!worker.current) throw Error("Unavailable");
        worker.current.postMessage(command, command.type === "preview" ? [command.reply] : []);
      } catch {
        fail();
      }
    },
    [fail],
  );

  useEffect(() => {
    let active: Worker;
    try {
      active = new ComparisonWorker({ name: `gaptrace-${session}` });
    } catch {
      fail();
      return;
    }
    worker.current = active;
    active.onerror = active.onmessageerror = () => {
      if (worker.current === active) fail();
    };
    active.onmessage = ({ data }: MessageEvent<Reply>) => {
      // Cancel and reset retire the entire run, including already queued messages.
      if (worker.current !== active) return;
      switch (data.type) {
        case "ready":
          setReady(true);
          break;
        case "profiles": {
          setProfiles(data.profiles);
          if (sample.current) {
            const selected = { a: sampleFields, b: sampleFields };
            setStage("comparing");
            setFields(selected);
            send({ type: "compare", fields: selected, choices: defaults, hidden: [] });
          } else {
            // Going back or swapping files keeps the masks. If a replacement
            // drops a selected header, require review with all columns hidden.
            const names = new Set([...data.profiles.a.headers, ...data.profiles.b.headers]);
            setHidden((previous) =>
              previous.every((name) => names.has(name)) ? previous : [...names],
            );
            setFields({ a: data.profiles.a.suggestion, b: data.profiles.b.suggestion });
            setStage("review");
          }
          break;
        }
        case "counts":
          setCounts(data.counts);
          setStage("result");
          break;
        case "result":
          setEntries(data.entries);
          setSummary(data.summary);
          setStage("result");
          break;
        case "repairs":
          if (data.request === repairRequest.current) {
            setRepairs({ busy: false, view: data.view });
          }
          break;
        case "report":
          if (data.request === exportRequest.current) {
            exportRequest.current++;
            setExports(saveReport(data.file, data.format));
          }
          break;
        case "entries":
          if (data.request === entryRequest.current) {
            setEntries(data.entries);
            setLoadingEntries(false);
          }
          break;
        case "rows": {
          const item = requested.current;
          if (data.request === rowRequest.current && item?.id === data.id)
            setDetail({ item, rows: data.rows });
          break;
        }
        case "error":
          clearResult();
          setStage(data.stage === "read" ? "files" : "review");
          setError(data.message);
      }
    };
    return () => active.terminate();
  }, [session, fail, send, clearResult]);

  const keyA = fields?.a.key;
  const keyB = fields?.b.key;
  const rules = choices.normalize;
  const mask = profiles && fields ? maskFor(profiles, fields, hidden) : undefined;
  const hideKey = !!mask?.key;
  const previewToken = JSON.stringify([keyA, keyB, rules, hideKey]);
  useLayoutEffect(() => {
    setPreview(undefined);
    if (stage !== "review" || !keyA || !keyB) return;
    // Retire the return channel on the same commit as the column change.
    // A pending unmasked preview must never reach the new selection.
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<Preview>) => setPreview(data);
    const timer = setTimeout(
      () =>
        send({
          type: "preview",
          a: keyA,
          b: keyB,
          hideKey,
          rules,
          token: previewToken,
          reply: port2,
        }),
      80,
    );
    return () => {
      clearTimeout(timer);
      port1.close();
      port2.close();
    };
  }, [stage, keyA, keyB, hideKey, rules, previewToken, send]);

  function simulate(change: RepairAction) {
    if (change.action === "close") setRepairs(undefined);
    else {
      if (repairs?.busy) return;
      let view = repairs?.view ?? null;
      if (change.action === "select" && view) {
        // Reflect the input synchronously. Only the worker supplies financial results.
        const index = change.index - view.start;
        view = {
          ...view,
          prediction: null,
          measured: null,
          items: view.items.map((item, i) =>
            i === index ? { ...item, checked: !item.checked } : item,
          ),
        };
      }
      setRepairs({ busy: true, view });
    }
    send({ type: "repairs", request: ++repairRequest.current, change });
  }
  function read(files: Pair<Source>, isSample = false) {
    setSources(files);
    setCancelled(false);
    if (isSample) setHidden([]);
    sample.current = isSample;
    setStage("reading");
    setError("");
    send({ type: "read", sources: files });
  }
  function edit() {
    clearResult();
    send({ type: "discard" });
    setStage("review");
  }
  const shown = profiles && mask && visibleProfiles(profiles, mask);
  const names = hidden.length
    ? { a: "File A", b: "File B" }
    : sample.current
      ? { a: "Distributor submission", b: "Staging export" }
      : { a: sources.a ? nameOf(sources.a) : "", b: sources.b ? nameOf(sources.b) : "" };
  const busy = stage === "reading" || stage === "comparing";
  const intro =
    stage === "files"
      ? hidden.length
        ? "Masks carry over by column name. If a masked header disappears, all columns start hidden."
        : "Find missing rows and changed amounts, even when totals match."
      : stage === "review"
        ? "Confirm the columns and how to compare repeated keys. Raw keys are the default."
        : counts
          ? "Only counts are shown because an amount column is masked."
          : hidden.length
            ? "Masking is on. Check visible fields and totals before sharing."
            : sample.current
              ? "TradePulse sample · Synthetic promotion claims in thousands of VND."
              : "Select any key to check the source rows and the evidence behind its finding.";
  return (
    <>
      <header>
        <div className="nav">
          <div className="brand">
            <img src={mark} width="36" height="36" alt="" />
            GapTrace
          </div>
          <div className="privacy">
            <Icon name="ShieldCheck" />
            Local processing
          </div>
          <VerifyButton />
          <button type="button" className="plain" onClick={() => setGuide(true)}>
            <Icon name="CircleHelp" />
            How it works
          </button>
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <h1 tabIndex={-1} ref={title}>
              {titles[stage]}
            </h1>
            {!busy && <p>{intro}</p>}
          </div>
          {!busy && (stage !== "files" || sources.a || sources.b || error) && (
            <div className="result-actions">
              <button type="button" className="plain" onClick={() => reset()}>
                <Icon name="RotateCcw" />
                Start over
              </button>
              {stage === "result" && summary && (
                <button
                  type="button"
                  className="secondary simulate"
                  aria-haspopup="dialog"
                  onClick={() => simulate({ action: "open", side: "b" })}
                >
                  <Icon name="Play" />
                  Simulate repairs
                </button>
              )}
              {stage === "result" && summary && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="primary"
                  onClick={() => setExports({})}
                >
                  <Icon name="Download" />
                  Export results
                </button>
              )}
            </div>
          )}
        </div>
        {error && (
          <div tabIndex={-1} role="alert" className="alert" ref={alert}>
            <Icon name="CircleAlert" />
            {error}
          </div>
        )}
        {busy && (
          <div className="sheet progress">
            <Icon name="LoaderCircle" className="spin" />
            <p role="status">Processing locally in this tab…</p>
            <button type="button" className="secondary" onClick={() => reset(empty, true)}>
              Cancel
            </button>
          </div>
        )}
        {cancelled && (
          <p role="status" className="cancelled">
            Comparison cancelled. Files and results cleared.
          </p>
        )}
        {!cancelled && !ready && !error && <p role="status">Starting local processing…</p>}
        {ready && stage === "files" && (
          <Inputs
            sources={sources}
            change={(next) => {
              setSources(next);
              setCancelled(false);
              setError("");
            }}
            read={() => {
              if (sources.a && sources.b) read({ a: sources.a, b: sources.b });
            }}
            sample={() =>
              read(
                {
                  a: { data: sampleA, delimiter: "comma" },
                  b: { data: sampleB, delimiter: "comma" },
                },
                true,
              )
            }
          />
        )}
        {stage === "review" && profiles && fields && mask && (
          <Review
            mask={mask}
            setHidden={setHidden}
            choices={choices}
            setChoices={(next) => {
              setChoices(next);
              setError("");
            }}
            preview={preview?.token === previewToken ? preview : undefined}
            profiles={profiles}
            fields={fields}
            names={names}
            change={(next) => {
              setFields(next);
              setError("");
            }}
            back={() => {
              if (!sample.current) setHidden([...mask.hidden]);
              reset(sample.current ? empty : sources);
            }}
            compare={() => {
              setStage("comparing");
              setError("");
              // Keep the editable posting draft out of a comparison of totals.
              const active =
                choices.grain === "posting"
                  ? choices
                  : { grain: choices.grain, normalize: choices.normalize, tolerance: "0" };
              send({ type: "compare", fields, choices: active, hidden });
            }}
          />
        )}
        {stage === "result" && counts && <CountsOnly counts={counts} edit={edit} />}
        {stage === "result" && shown && fields && entries && summary && (
          <Results
            summary={summary}
            entries={entries}
            names={names}
            profiles={shown}
            fields={fields}
            edit={edit}
            loading={loadingEntries}
            filter={filter}
            load={(start, next) => {
              setFilter(next);
              setLoadingEntries(true);
              requested.current = null;
              send({ type: "entries", start, filter: next, request: ++entryRequest.current });
            }}
            inspect={(item) => {
              requested.current = item;
              send({ type: "rows", id: item.id, start: 0, request: ++rowRequest.current });
            }}
          />
        )}
        {detail && shown && fields && summary && (
          <RowEvidence
            fields={fields}
            summary={summary}
            {...detail}
            profiles={shown}
            load={(start) =>
              send({ type: "rows", id: detail.item.id, start, request: ++rowRequest.current })
            }
            close={() => {
              requested.current = null;
              setDetail(undefined);
            }}
          />
        )}
      </main>
      {repairs && summary && (
        <Repairs
          summary={summary}
          state={repairs}
          change={simulate}
          close={() => simulate({ action: "close" })}
        />
      )}
      {exports && summary && profiles && mask && (
        <Exports
          mask={mask}
          state={exports}
          textSources={{
            a: typeof sources.a?.data === "string",
            b: typeof sources.b?.data === "string",
          }}
          clearStatus={() => setExports({})}
          rows={profiles.a.count + profiles.b.count}
          close={() => {
            exportRequest.current++;
            setExports(undefined);
          }}
          request={(format, contract) => {
            setExports({ pending: format });
            send({
              type: "report",
              format,
              request: ++exportRequest.current,
              ...(contract && { contract }),
            });
          }}
        />
      )}
      {guide && <Guide close={() => setGuide(false)} />}
    </>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Worksheet />);
