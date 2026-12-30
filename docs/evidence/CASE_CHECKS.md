# Checking the hand-worked examples

Run this from the project root with Python 3.11 or later. It checks the arithmetic on the ten example files and re-creates both calendar windows. It reads the proposed row groups as given. It makes no matching or cause decisions and exercises no product code. A green result says nothing about detector accuracy.

```sh
python3 - <<'PY'
import csv
from datetime import datetime, timezone, timedelta
from decimal import Decimal as D
from itertools import permutations
from pathlib import Path

def load(case, part):
    with (Path("fixtures/understand") / case / (part + ".csv")).open() as f:
        return list(csv.DictReader(f))

def total(rows):
    return sum((D(row["amount"]) for row in rows), D(0))

def indices(value):
    return list(map(int, value.split("|"))) if value else []

for case, targets in [
    ("offset", (230, 230, 0, 250)),
    ("cutoff", (180, 150, -30, 130)),
    ("collision", (100, 105, 5, 5)),
]:
    a, b, ledger = (load(case, k) for k in ("a", "b", "expected"))
    seen_a, seen_b = [], []
    for entry in ledger:
        left, right = (indices(entry[k]) for k in ("a_rows", "b_rows"))
        assert left or right
        seen_a.extend(left)
        seen_b.extend(right)
        delta = total(b[i-1] for i in right) - total(a[i-1] for i in left)
        assert delta == D(entry["amount"]), (case, entry)
    assert sorted(seen_a) == list(range(1, len(a)+1))
    assert sorted(seen_b) == list(range(1, len(b)+1))
    gross = sum(abs(D(r["amount"])) for r in ledger)
    assert total(ledger) == total(b) - total(a)
    assert (total(a), total(b), total(ledger), gross) == targets
    if case == "offset":
        assert b[0] == b[1] == a[0] and a[2] == b[2]
        assert a[1]["event_id"] not in {r["event_id"] for r in b}
        for rows, gap in [(b[1:], -125), (b+[a[1]], 125), (b[1:]+[a[1]], 0)]:
            assert total(rows) - total(a) == gap
    if case == "cutoff":
        for offset, expected in [(7, a), (0, b)]:
            tz = timezone(timedelta(hours=offset))
            actual = [row for row in load(case, "source")
                      if datetime.fromisoformat(row["occurred_at"]).astimezone(tz).strftime("%Y-%m") == "2026-11"]
            assert actual == expected
        assert total(b[0:2]) - total(a) == -80
    if case == "collision":
        assert len({r["item_id"] for r in a}) == 2
        assert {r["item_id"].lstrip("0") for r in a+b} == {"17"}
        costs = {sum(abs(D(x["amount"])-D(y["amount"])) for x,y in zip(a,p))
                 for p in permutations(b)}
        assert costs == {15,55}
    print(case, "OK", *targets)
PY
```

## Observed on 27 December 2026

The scoped QA session and lead rerun both exited with code 0. Each returned three successful cases and no failure. Columns after OK are A total, B total, net gap and gross at ledger grouping.

```text
offset OK 230 230 0 250
cutoff OK 180 150 -30 130
collision OK 100 105 5 5
```

For the collision, 5 is the absolute change of one unresolved group. Item-level gross cannot be recovered from these exports. The two possible one-to-one pairings produce 15 or 55. The check asserts both.
