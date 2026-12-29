"""Black-box conformance tests. All mutations use private local copies."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


def digest(data):
    return hashlib.sha256(data).hexdigest()


def anchor(folder):
    return (folder / "trusted.sha256").read_text(encoding="ascii").removesuffix("\n")


def files(folder, cert="certificate.json"):
    return [folder / cert, folder / "a.csv", folder / "b.csv"]


EQUAL = Path("samples/equal")
OFFSET = Path("samples/offset")
CONTRACT = ["--contract", OFFSET / "gaptrace.yml"]
MIB = 1 << 20


class Verify(unittest.TestCase):
    def check(self, args, code, reason, *, direct=False):
        command = (["./gaptrace-verify"] if direct
                   else [sys.executable, "-B", "gaptrace-verify"])
        proc = subprocess.run(command + args, shell=False, capture_output=True, timeout=30)
        self.assertEqual(proc.returncode, code)
        self.assertEqual(proc.stderr, b"")
        self.assertTrue(proc.stdout.endswith(b"\n"))
        self.assertEqual(proc.stdout.count(b"\n"), 1)
        fields = json.loads(proc.stdout.decode("utf-8"), object_pairs_hook=list)
        result = ("VERIFIED", "INVALID", "CONSISTENT", "ERROR")[code]
        self.assertCountEqual(fields, [("result", result), ("reason", reason)])

    def test_direct_launch_with_spaces(self):
        folder = self.folder / "input files"
        folder.mkdir()
        for source in files(OFFSET) + [CONTRACT[1]]:
            (folder / source.name).write_bytes(source.read_bytes())
        args = files(folder) + ["--contract", folder / CONTRACT[1].name,
                                "--expected-sha256", anchor(OFFSET)]
        self.check(args, 0, "ok", direct=True)

    def test_examples(self):
        for folder, options in ((EQUAL, []), (OFFSET, CONTRACT)):
            with self.subTest(folder=folder):
                args = files(folder) + options
                self.check(args, 2, "no_anchor")
                self.check(args + ["--expected-sha256", anchor(folder)], 0, "ok", direct=True)
        alternative = files(EQUAL, "reassigned.json")
        self.check(alternative, 2, "no_anchor")
        self.check(alternative + ["--expected-sha256", anchor(EQUAL)], 1, "anchor")

    def test_usage(self):
        for args in ([], ["--help"], files(EQUAL)[:2], files(OFFSET),
                     files(EQUAL) + CONTRACT, files(EQUAL) + ["--expected-sha"],
                     files(EQUAL) + ["--extra"], files(OFFSET) + CONTRACT * 2,
                     files(EQUAL) + ["--expected-sha256", anchor(EQUAL)] * 2):
            with self.subTest(args=args):
                self.check(args, 3, "usage")
        for value in ("", "a" * 63, "a" * 65, "A" * 64, "g" * 64, "a" * 64 + "\n"):
            self.check(files(EQUAL) + ["--expected-sha256", value], 3, "usage")

    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=".")
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.cert, self.a, self.b = files(self.folder)
        self.load_sample(EQUAL)

    def load_sample(self, folder):
        for source, target in zip(files(folder), files(self.folder)):
            target.write_bytes(source.read_bytes())
        self.data = json.loads(self.cert.read_bytes())

    def write(self):
        self.cert.write_bytes(json.dumps(self.data, ensure_ascii=True).encode("ascii"))

    def table(self, side, raw):
        getattr(self, side).write_bytes(raw)
        self.data[side]["hash"] = digest(raw)

    def verify(self, code=2, reason="no_anchor", options=()):
        self.write()
        self.check(files(self.folder) + list(options), code, reason)

    def test_io(self):
        for target in (self.folder, self.folder / "missing"):
            for i in range(3):
                args = files(self.folder)
                args[i] = target
                self.check(args, 3, "io")
            self.check(files(OFFSET) + ["--contract", target], 3, "io")

    def test_anchor_on_exact_bytes(self):
        raw = json.dumps(self.data, indent=2).encode() + b"\r\n"
        self.cert.write_bytes(raw)
        self.check(files(self.folder) + ["--expected-sha256", digest(raw)], 0, "ok")
        self.check(files(self.folder) + ["--expected-sha256", anchor(EQUAL)], 1, "anchor")
        self.cert.write_bytes(raw[:-2])
        self.check(files(self.folder) + ["--expected-sha256", digest(raw)], 1, "anchor")

    def test_input_and_contract(self):
        self.load_sample(OFFSET)
        self.a.write_bytes(self.a.read_bytes().replace(b"E01,125.00", b"E01,125.01"))
        self.verify(1, "input", CONTRACT)
        self.load_sample(OFFSET)
        self.b.write_bytes(b"\xef\xbb\xbf" + self.b.read_bytes())
        self.verify(1, "input", CONTRACT)
        self.load_sample(OFFSET)
        contract = self.folder / "test.yml"
        options = ["--contract", contract]
        contract.write_bytes(CONTRACT[1].read_bytes() + b"\n")
        self.verify(1, "contract", options)
        for raw in (b"", b"\xff\x00", b"x" * MIB):
            contract.write_bytes(raw)
            self.data["contractHash"] = digest(raw)
            if raw:
                self.verify(options=options)
            else:
                self.verify(1, "contract", options)
        self.load_sample(EQUAL)
        self.data["contractHash"] = digest(b"{}\n")
        self.verify(1, "contract")

    def test_invalid_json(self):
        raw = self.cert.read_bytes()
        for index, bad in enumerate((
            b"", b"[]", b"\xef\xbb\xbf" + raw, raw + b"{}", raw[:-2], b"\xff",
            raw.replace(b'"version":1', b'"version":1,"version":1'),
            raw.replace(b'"count":2', br'"co\u0075nt":2,"count":2'),
            raw.replace(b'"a":[1]', b'"a":[1],"a":[1]'),
            raw.replace(b"matched", br"\ud800"),
            *(raw.replace(b'"version":1', b'"version":' + token)
              for token in (b"true", b"NaN", b"Infinity", b"-Infinity", b"1.0",
                            b"1e0", b"01", b"1" * 5000))
        )):
            with self.subTest(case=index):
                self.cert.write_bytes(bad)
                self.check(files(self.folder), 1, "schema")
        for depth in (12, 13, 5000):
            self.cert.write_bytes(b"[" * depth + b"]" * depth)
            expected = (1, "schema") if depth == 12 else (3, "limit")
            self.check(files(self.folder), *expected)

    def test_schema(self):
        for obj in (self.data, self.data["a"], self.data["entries"][0]):
            for field in list(obj):
                saved = obj.pop(field)
                self.verify(1, "schema")
                obj[field] = saved
            obj["unknown"] = "private"
            self.verify(1, "schema")
            del obj["unknown"]
        for obj, key, values in (
            (self.data, "scale", [False, -1, 13, "2"]),
            (self.data, "version", [2, True, "1"]),
            (self.data, "engine", ["1.01.0", "1.2.3\n", "1234567.0.0", "١.2.3"]),
            (self.data, "mode", ["other", None]),
            (self.data, "gap", ["-0", "+0", "00", "0\n", "1"*57, 0]),
            (self.data, "gross", ["-1", "-0", "0.0"]),
            (self.data, "entries", [[], {}, [None]]),
            (self.data["a"], "hash", ["a"*63, "a"*64 + "\n", "A"*64]),
            (self.data["a"], "keys", [[1, 1], [], [True], [0], [513]]),
            (self.data["a"], "assignment", [[], [True, 2], [0], [400001]]),
            (self.data["a"], "count", [0, 200001]),
            (self.data["b"], "measure", [0, 513, False]),
            (self.data["b"], "delimiter", ["pipe"]),
            (self.data["b"], "decimal", ["none"]),
            (self.data["b"], "group", ["space"]),
            (self.data["entries"][0], "cause", ["other", []]),
            (self.data["entries"][0], "a", [[0], [200001], [True], "1"]),
        ):
            saved = obj[key]
            for value in values:
                with self.subTest(key=key, value=value):
                    obj[key] = value
                    self.verify(1, "schema")
            obj[key] = saved
        self.data["entries"][0].update(a=[], b=[])
        self.verify(1, "schema")

    def test_table_syntax(self):
        for raw in (b"", b"\xff", b"k,v\nx,1\ny,\x001", b"k,v\nx,1\ry,1",
                    b"k,v\n\nx,1\ny,1", b"k,v\nx,1\ny,1\n\r\n",
                    b'k,v\nx",1\ny,1', b'k,v\n "x",1\ny,1', b'k,v\n"x" ,1\ny,1',
                    b'k,v\n"x,1\ny,1', b'k,v\n"x"a,1\ny,1',
                    b"k,v\nx,1,\ny,1", b"k,v\nx,1\ny", b"k, k\t\nx,1\ny,1",
                    b" \t,v\nx,1\ny,1", b"k,v\n \t,1\ny,1", b'k,v\n"",1\ny,1'):
            with self.subTest(raw=raw):
                self.table("a", raw)
                self.verify(1, "table")

    def test_logical_records(self):
        self.table("a", b'\xef\xbb\xbf"k,1",value,other\r\n"x""\r\n\n,1", 1 ,\n"a\rb","1.0",')
        self.table("b", "é\te\u0301\tv\n1\t1\t1\n\u00a0\t2\t1.00\r\n".encode())
        self.data["b"].update(measure=3, delimiter="tab")
        self.verify()
        self.data["b"]["keys"] = [1, 2]
        self.verify(1, "table")
        self.data["b"]["keys"] = [1]
        for key, value in (("keys", [2]), ("measure", 4), ("count", 1),
                           ("group", "dot")):
            saved = self.data["a"][key]
            self.data["a"][key] = value
            self.verify(1, "table")
            self.data["a"][key] = saved

    def test_bad_numbers(self):
        self.data["a"]["group"] = "comma"
        for value in ("", "+1", "--1", "1e0", "1.", ".1", "1.000", "1 0", "$1",
                      "١", "１", "1\u00a0", "1\n", "1,00", "1,,000", "1234,000",
                      "1,000.0,0", "0"*38 + "1"):
            with self.subTest(value=value):
                self.table("a", f'k,v\nx,"{value}"\ny,1'.encode())
                self.verify(1, "number")

    def test_scaled_units(self):
        for scale, value, units in ((0, "-000", 0), (2, " \t-1.234,5\t", -123450),
                                    (2, "01.000.001,01", 100000101),
                                    (12, "9"*38 + "," + "9"*12, 10**50 - 1)):
            self.table("a", f'k,v\nx,"{value}"\ny,-0'.encode())
            self.table("b", b"k,v\nz,0\ny,0")
            self.data.update(scale=scale, gap=str(-units), gross=str(abs(units)))
            self.data["a"].update(decimal="comma", group="dot", sum=str(units))
            self.data["b"]["sum"] = "0"
            self.data["entries"][0]["delta"] = str(-units)
            self.verify()
        self.data["scale"] = 0
        self.table("a", b'k,v\nx,"1,0"\ny,0')
        self.verify(1, "number")

    def test_tampered_arithmetic(self):
        self.load_sample(OFFSET)
        for obj, field, value, reason in (
            (self.data["entries"][0], "delta", "1", "entry"),
            (self.data["a"], "sum", "23001", "total"),
            (self.data["b"], "sum", "23001", "total"),
            (self.data, "gross", "0", "total"),
            (self.data, "gap", "-1", "total")
        ):
            saved = obj[field]
            obj[field] = value
            self.verify(1, reason, CONTRACT)
            obj[field] = saved
        # Merge the two offsetting entries. Gross must be computed after grouping.
        self.data["entries"].pop()
        self.data["entries"][1].update(b=[2], delta="0")
        self.data["b"]["assignment"] = [1, 2, 3]
        self.data["gross"] = "0"
        self.verify(options=CONTRACT)

    def test_changed_data_with_new_hash_and_totals(self):
        # Keep the sums, gap and gross correct but attribute the extra cent
        # to the wrong entry. Only checking aggregate arithmetic would miss it.
        self.table("b", b"k,v\nx,1.01\ny,1.00\n")
        self.data["b"]["sum"] = "201"
        self.data.update(gap="1", gross="1")
        self.data["entries"][1]["delta"] = "1"
        self.verify(1, "entry")
        self.data["entries"][1]["delta"] = "0"
        self.data["entries"][0]["delta"] = "1"
        self.verify()

    def test_numeric_order_and_one_sided_entries(self):
        # Twelve B-only entries follow the A entry regardless of cause.
        self.table("b", b"k,v\n" + b"z,0\n" * 12)
        self.data["b"].update(count=12, assignment=list(range(2, 14)), sum="0")
        self.data["a"]["assignment"] = [1, 1]
        causes = ("matched duplicate key_format category_filter date_cutoff factor "
                  "sign rounding changed only_a only_b unexplained").split()
        entries = [dict(a=[1, 2], b=[], cause="only_a", delta="-200")]
        entries.extend(dict(a=[], b=[i], cause=c, delta="0")
                       for i, c in enumerate(causes, 1))
        self.data.update(entries=entries, gross="200", gap="-200")
        self.verify()
        entries[-1], entries[-2] = entries[-2], entries[-1]
        self.data["b"]["assignment"][-2:] = [13, 12]
        self.verify(1, "coverage")

    def test_maximum_columns_and_keys(self):
        header = ",".join(map(str, range(512))).encode()
        for side in "ab":
            self.table(side, header + b"\n" + (b"x," * 511 + b"1\n") * 2)
            self.data[side].update(keys=list(range(1, 512)), measure=512)
        self.verify()
        self.table("b", header + b"\n" + (b"x," * 510 + b" ,1\n") * 2)
        self.verify(1, "table")

    def test_maximum_rows(self):
        count = 200000
        self.table("a", b"k,v\n" + b"x,0\n" * count)
        self.data["a"].update(count=count, assignment=[1] * count, sum="0")
        self.data["b"]["assignment"] = [1, 1]
        entry = dict(a=list(range(1, count + 1)), b=[1, 2], cause="matched", delta="200")
        self.data.update(entries=[entry], gap="200", gross="200")
        self.verify()

    def test_untrusted_bytes_in_unused_columns(self):
        for token in (b"\0", b"\xff", b"\xed\xa0\x80"):
            self.table("a", b"k,v,u\nx,1," + token + b"\ny,1,\n")
            self.verify(1, "table")

    def test_fifo(self):
        import os
        if not hasattr(os, "mkfifo"):
            self.skipTest("FIFO creation unavailable")
        pipe = self.folder / "pipe"
        os.mkfifo(pipe)
        self.check([self.cert, self.a, pipe], 3, "io")

    def test_coverage(self):
        self.table("a", b"k,v\nx,1\ny,0")
        self.data["a"]["sum"] = "100"
        self.data.update(gap="100", gross="100")
        self.data["entries"][1]["delta"] = "100"
        self.verify()
        for assignment in ([1], [1, 2, 3], [1, 1], [1, 3]):
            self.data["a"]["assignment"] = assignment
            self.verify(1, "coverage")
        self.data["a"]["assignment"] = [1, 2]
        first, second = self.data["entries"]
        for rows in ([], [2, 2], [3]):
            second["a"] = rows
            self.verify(1, "coverage")
        second["a"] = [2]
        first["a"] = [1, 2]
        self.verify(1, "coverage")
        first["a"] = [1]
        self.data["entries"].reverse()
        for side in "ab":
            self.data[side]["assignment"] = [2, 1]
        self.verify(1, "coverage")
        self.data["entries"] = [dict(a=[2, 1], b=[1, 2], cause="factor", delta="100")]
        for side in "ab":
            self.data[side]["assignment"] = [1, 1]
        self.verify(1, "coverage")
        self.data["entries"][0]["a"] = [1, 2]
        self.verify()

    def test_file_limits(self):
        for target, size in ((self.a, 64), (self.b, 64), (self.cert, 128),
                             (self.folder / "contract", 1)):
            self.load_sample(OFFSET)
            options = CONTRACT if target in files(self.folder) else ["--contract", target]
            with target.open("wb") as stream:
                stream.truncate(size * MIB + 1)
            self.check(files(self.folder) + options, 3, "limit")

    def test_table_limits(self):
        self.table("a", b'k,v\n"' + b'""' * MIB + b'",1\ny,1')
        self.verify()
        for raw in (b"k,v\n" + b"x,1\n"*200001, b"k,v\n", b"x,"*512 + b"v\n",
                    b"k,v\n" + "é".encode() * (MIB//2) + b"x,1\ny,1"):
            self.table("a", raw)
            self.verify(3, "limit")


if __name__ == "__main__":
    unittest.main()
