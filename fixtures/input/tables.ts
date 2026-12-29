interface TableCase {
  delimiter: "comma" | "tab";
  text: string;
  headers: string[];
  rows: string[][];
}

// Replay B03 with tableCases(51103, 300). The original cells are the oracle.
// Column 1 is the key and column 2 uses decimal dot, no grouping and scale 2.
export function* tableCases(seed: number, count: number): Generator<TableCase> {
  let state = seed >>> 0;
  function draw(limit: number): number {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 0x100000000) * limit);
  }

  for (let i = 0; i < count; i++) {
    const delimiter = i % 2 === 0 ? "comma" : "tab";
    const separator = delimiter === "comma" ? "," : "\t";
    const headers = ["id", "amount", "note"];
    const clean = i % 8 < 2;
    const notes = [
      "plain",
      "  padded  ",
      "Hà Nội 🧾",
      "e\u0301",
      "é",
      "a,b\tc",
      'say "yes"',
      "one\ntwo",
      "one\r\ntwo",
      "",
    ];
    const rows = Array.from({ length: 1 + draw(6) }, (_, index) => [
      `00${index + 1}`,
      `${draw(2001) - 1000}.25`,
      clean ? "plain" : (notes[draw(notes.length)] ?? ""),
    ]);
    if (!clean) {
      rows.push(
        [" 007 ", "-0.50", `Hà Nội${separator}"🧾"\r\nnext`],
        ["008", "1.00", "a\nb"],
        ["009", "0", i % 8 < 6 ? "" : '"end"'],
      );
    }

    function encode(cell: string): string {
      const required = cell.includes(separator) || /["\r\n]/u.test(cell);
      if (required || (!clean && cell !== "" && draw(4) === 0)) {
        return `"${cell.replaceAll('"', '""')}"`;
      }
      return cell;
    }

    const eol = draw(2) === 0 ? "\n" : "\r\n";
    const bom = !clean && draw(2) === 0 ? "\uFEFF" : "";
    const records = [headers, ...rows].map((row) => row.map(encode).join(separator));
    const text = bom + records.join(eol) + (draw(2) === 0 ? eol : "");
    yield { delimiter, text, headers, rows };
  }
}
