"""Cross-check the frozen submission against tracked evidence. Run with Python 3.11+."""

import csv
import hashlib
import json
import re
from datetime import datetime
from decimal import Decimal
from pathlib import Path

if not __debug__:
    raise SystemExit("Run without Python optimization so all assertions execute.")

evidence = Path(__file__).resolve().parents[1]
docs = evidence.parent
root = docs.parent


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


submission = (docs / "SUBMISSION.md").read_text(encoding="utf-8")
for title, size in [("Summary", 50), ("Description", 150)]:
    body = submission.split(f"## {title} · {size} words\n", 1)[1].split("\n## ", 1)[0]
    assert len(body.split()) == size
pdf = (evidence / "evidence-pack.pdf").read_bytes()
assert hashlib.sha256(pdf).hexdigest() == "453bda2fcee386501ac127e98f68b747e0f8ed0b6f1fc02a9199ab53f0e9b9a0"
print("Two summaries (50, 150) and frozen PDF digest match")

ledger = read(evidence / "d01/ledger.json")
sample = root / "fixtures/certificate/v1/offset"
assert ledger["scale"] == 2
for side in "ab":
    with (sample / f"{side}.csv").open(newline="", encoding="utf-8") as stream:
        amounts = [Decimal(row["amount"]) for row in csv.DictReader(stream)]
    assert amounts == [125, 125, -20]
    assert sorted(i for row in ledger["entries"] for i in row[side]) == [1, 2, 3]
    assert int(ledger["totals"][side]) == sum(amounts) * 100 == 23000
changes = [int(entry["delta"]) for entry in ledger["entries"]]
assert changes == [0, -12500, 0, 12500]
totals = ledger["totals"]
assert sum(changes) == int(totals["net"]) == 0
assert sum(map(abs, changes)) == int(totals["gross"]) == int(totals["located"]) == 25000
assert totals["explained"] == "12500"
assert read(sample / "certificate.json")["entries"][3]["delta"] == "12500"
copy = read(evidence / "d01/run.json")["steps"][2]
assert [row[-1] for row in copy["measured"]] == ["105.00", "−125.00", "125.00"]
assert read(evidence / "d01/decision.json")["status"] == "FAIL"
print("Six row references, four entries, policy and simulated repair match")

split = read(root / "bench/gapbench/results.json")["holdout"]
g = split["gaptrace"]
assert split["cases"] == 48 * 33 == 1584 and g["total"]["rows"] == 16829
assert g["review"]["rows"]["hits"] == g["review"]["rows"]["planted"] == 6041
base = split["baseline"]["review"]["rows"]
assert base["hits"] == 5273 and base["predicted"] - base["hits"] == 384
patterns = g["patterns"]["rows"]
assert [patterns[k] for k in ("hits", "predicted", "planted")] == [2672, 3704, 3713]
for unit, expected in [("rows", ["72.14%", "71.96%"]), ("cents", ["97.93%", "42.02%"])]:
    data = g["patterns"][unit]
    rates = [f'{Decimal(data["hits"]) / Decimal(data[k]):.2%}' for k in ("predicted", "planted")]
    assert rates == expected == [data["precision"], data["recall"]]
negative = next(row for row in g["byFamily"] if row["family"] == "negative")
assert negative["patterns"]["rows"]["hits"] == 0
assert negative["patterns"]["rows"]["predicted"] == g["falseExplanations"]["rows"] == 1032
months = read(root / "bench/ons/revisions.json")["monthlyRates"]
assert len(months) == 12 and sum(Decimal(m["revision"]) != 0 for m in months) == 10
print("Holdout denominators, precision, recall, misleading labels and public revisions match")

for name, seconds in [("astra", 7.705), ("sol", 9.430)]:
    before, after = [(evidence / f"b07/{name}-{phase}.txt").read_text() for phase in ("before", "first")]
    assert "5 failed | 18 passed (23)" in before and "23 passed (23)" in after
    start = datetime.fromisoformat(re.search(r"^start (.+)$", before, re.M)[1])
    end = datetime.fromisoformat(re.search(r"^end (.+)$", after, re.M)[1])
    assert (end - start).total_seconds() == seconds
review = (docs / "05-review.md").read_text(encoding="utf-8")
assert [review.count(f"| {level} ·") for level in ("High", "Medium", "Low")] == [3, 3, 2]
assert len(read(evidence / "s01/published.json")["assets"]) == 6
prs = read(evidence / "a02/checks.json")["pullRequests"]
cases = read(evidence / "a02/decisions.json")["cases"]
for pr, case, expected in zip(prs, cases, [(56, "PASS", "CLEAN", "0"), (57, "FAIL", "BLOCKED", "25000")], strict=True):
    assert pr["headRefOid"] == case["head"] == pr["workspace"]["head_sha"]
    assert pr["workspace"]["checksPassed"] == 477 and case["cli"]["gap"] == "0"
    assert (pr["number"], case["cli"]["status"], pr["mergeStateStatus"], case["cli"]["gross"]) == expected
print("B07 intervals, review outcomes, release inventory and both PR records match")
