import { prepareTables, type AmountFormat, type Table } from "@gaptrace/engine";

export interface Fields {
  key: number;
  measure: number;
  date: number;
  category: number;
  format: "auto" | "dot" | "comma";
}

function mapping(fields: Fields) {
  return {
    keys: [fields.key],
    measure: fields.measure,
    ...(fields.date && { date: fields.date }),
    ...(fields.category && { category: fields.category }),
  };
}
function format(decimal: "dot" | "comma"): AmountFormat {
  return { decimal, group: decimal === "dot" ? "comma" : "dot" };
}

export function prepare(files: Record<"a" | "b", Table>, { a, b }: Record<"a" | "b", Fields>) {
  return prepareTables(
    files.a,
    files.b,
    { a: mapping(a), b: mapping(b) },
    {
      ...(a.format !== "auto" && { a: format(a.format) }),
      ...(b.format !== "auto" && { b: format(b.format) }),
    },
  );
}
