import type { ColumnMapping } from "@gaptrace/engine";

type Pair<T> = Record<"a" | "b", T>;
export const masked = "[masked]";
export class UnknownMask extends Error {}

export interface Mask {
  readonly hidden: ReadonlySet<string>;
  readonly key: boolean;
  readonly measure: boolean;
  readonly date: boolean;
  readonly category: boolean;
}

// Exact headers link matching columns even when their positions differ. A mapped
// role links aliases across exports. Follow overlaps until no new name is hidden.
export function resolveMask(
  tables: Pair<{ headers: readonly string[] }>,
  mappings: Pair<ColumnMapping>,
  requested: readonly string[],
): Mask {
  const names = new Set([...tables.a.headers, ...tables.b.headers]);
  const hidden = new Set(requested);
  for (const name of hidden) if (!names.has(name)) throw new UnknownMask();
  function linked(positions: (m: ColumnMapping) => readonly (number | undefined)[]) {
    return (["a", "b"] as const).flatMap((side) =>
      positions(mappings[side]).flatMap((n) => {
        const name = n && tables[side].headers[n - 1];
        return name ? [name] : [];
      }),
    );
  }
  const keys = linked((m) => m.keys);
  const amounts = linked((m) => [m.measure]);
  const dates = linked((m) => [m.date]);
  const categories = linked((m) => [m.category]);
  const selected = (group: string[]) => group.some((name) => hidden.has(name));
  let previous: number;
  do {
    previous = hidden.size;
    for (const group of [keys, amounts, dates, categories]) {
      if (selected(group)) for (const name of group) hidden.add(name);
    }
  } while (previous !== hidden.size);
  return {
    hidden,
    key: selected(keys),
    measure: selected(amounts),
    date: selected(dates),
    category: selected(categories),
  };
}

export function requireVisibleMeasure(mask?: Mask) {
  if (mask?.measure) throw Error("Masked amounts cannot be exported");
}
