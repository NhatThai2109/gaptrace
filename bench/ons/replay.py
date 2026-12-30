"""Check a local copy of ONS Table 1 and replay its two monthly rate columns."""

import csv
import hashlib
import io
import json
from decimal import Decimal
from pathlib import Path
import subprocess
import sys
import tempfile

# Office for National Statistics, Retail sales, Great Britain, December 2025.
# Contains public sector information licensed under the Open Government Licence v3.0.
# See README.md for publication links, licence and extraction details.
SOURCE = "24c2025f66dfc9c49f67a6d5e9a6f2fe533e3dd5a3666cacaf37865400347330"
MONTHS = "Dec Jan Feb Mar Apr May June July Aug Sept Oct Nov".split()


def project(raw):
    if hashlib.sha256(raw).hexdigest() != SOURCE:
        raise ValueError("This is not the archived table version. Review the source before comparing.")
    data = list(csv.reader(io.StringIO(raw.decode("utf-8"), newline="")))
    if data[3][1] != "Monthly Change" or data[3][3] != "Three-Monthly Change":
        raise ValueError("Unexpected measure")
    rates = []
    for i, name in enumerate(MONTHS):
        label, before, after, _, _ = data[i + 5]
        year = 2025 if i else 2024
        if label != f"{name} {year}":
            raise ValueError("Unexpected month")
        month = f"{year}-{i or 12:02d}"
        rates.append((month, before, after))
    return rates


def run(rates):
    with tempfile.TemporaryDirectory() as folder:
        files = []
        for col in (1, 2):
            path = Path(folder, f"release-{col}.csv")
            with path.open("x", encoding="utf-8", newline="") as out:
                writer = csv.writer(out, lineterminator="\n")
                writer.writerow(["month", "rate"])
                writer.writerows((row[0], row[col]) for row in rates)
            files.append(path)
        cli = Path(__file__).resolve().parents[2] / "apps/cli/dist/index.js"
        output = subprocess.check_output(
            ["node", cli, "run", *files, "--key", "month", "--measure", "rate"]
        )
    result = json.loads(output)
    if result["scale"] != 1 or result["status"] != "READY":
        raise ValueError("Unexpected scale or status")
    rows = []
    for i, ((month, a, b), entry) in enumerate(zip(rates, result["entries"], strict=True), 1):
        change = Decimal(b) - Decimal(a)
        if (entry["a"], entry["b"], entry["delta"], entry["cause"]) != (
            [i], [i], str(int(change * 10)), "changed" if change else "matched"
        ):
            raise ValueError(f"Unexpected entry for {month}")
        rows.append(dict(month=month, november=a, december=b, revision=str(change)))
    changes = [Decimal(row["revision"]) for row in rows]
    net, gross = sum(changes), sum(map(abs, changes))
    if (result["totals"]["net"], result["totals"]["gross"]) != (
        str(int(net * 10)), str(int(gross * 10))
    ):
        raise ValueError("Unexpected CLI totals")
    return dict(sourceSha256=SOURCE, monthlyRates=rows, sumOfRevisions=str(net),
                sumOfAbsoluteRevisions=str(gross), cli=result)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 bench/ons/replay.py TABLE.csv")
    print(json.dumps(run(project(Path(sys.argv[1]).read_bytes())), indent=2))
