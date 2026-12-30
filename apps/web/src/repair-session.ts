import {
  planRepairs,
  type PreparedTables,
  type Repair,
  type RepairPreview,
  type RepairMeasurement,
  type RepairTotals,
} from "@gaptrace/engine";
import type { Choices, Side } from "./protocol.js";

export type RepairAction =
  | { action: "open"; side: Side }
  | { action: "select"; index: number }
  | { action: "all" | "clear" | "next" | "previous" | "run" | "close" };

export interface RepairView {
  side: Side;
  start: number;
  total: number;
  selected: number;
  kinds: Repair["kind"][];
  items: { edit: Repair; checked: boolean }[];
  prediction: RepairTotals | null;
  measured: RepairMeasurement | null;
}

const pageSize = 5;

// Only proposal positions cross back from the UI. The worker owns the handles,
// original snapshot and the exact preview closure used by the Run button.
export function repairSession(input: PreparedTables, options: Choices, side: Side) {
  const plan = planRepairs(input, options, side);
  if (plan.status !== "READY") return;
  const edits = plan.repairs;
  const kinds = [...new Set(edits.map((e) => e.kind))];
  let selected = new Set<Repair>();
  let start = 0;
  let preview: RepairPreview | null = null;
  let measured: RepairMeasurement | null = null;
  return (action: RepairAction): RepairView | null => {
    switch (action.action) {
      case "open":
        if (action.side !== side) return null;
        break;
      case "select":
      case "all":
      case "clear": {
        if (action.action === "select") {
          const edit = edits[action.index];
          if (
            !edit ||
            !Number.isInteger(action.index) ||
            action.index < start ||
            action.index >= start + pageSize
          )
            return null;
          if (selected.has(edit)) selected.delete(edit);
          else selected.add(edit);
        } else selected = new Set(action.action === "all" ? edits : []);
        measured = null;
        preview = null;
        if (selected.size) {
          const pending = plan.predict([...selected]);
          if (pending.status !== "PREDICTED") return null;
          preview = pending;
        }
        break;
      }
      case "previous":
        if (start < pageSize) return null;
        start -= pageSize;
        break;
      case "next":
        if (start + pageSize >= edits.length) return null;
        start += pageSize;
        break;
      case "run": {
        if (!preview) return null;
        const result = preview.rerun();
        if (result.status !== "TESTED") return null;
        measured = result;
        break;
      }
      case "close":
        return null;
      default:
        return null;
    }
    return {
      side,
      start,
      total: edits.length,
      selected: selected.size,
      kinds,
      items: edits
        .slice(start, start + pageSize)
        .map((edit) => ({ edit, checked: selected.has(edit) })),
      prediction: preview?.prediction ?? null,
      measured,
    };
  };
}
