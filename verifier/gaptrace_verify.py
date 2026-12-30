"""Offline verification of reconciliation certificates, version 1."""
import hashlib
import json
import os
import re
import stat
import sys

MIB = 1 << 20
MAX_ROWS = 200_000
MAX_ENTRIES = 2 * MAX_ROWS
HASH = r"[0-9a-f]{64}"
RELEASE = r"(?:0|[1-9][0-9]{0,5})"
UNITS = r"0|-?[1-9][0-9]{0,55}"
CAUSES = (
    "matched", "duplicate", "key_format", "category_filter", "date_cutoff",
    "factor", "sign", "rounding", "changed", "only_a", "only_b", "unexplained",
)
RESULTS = ("VERIFIED", "INVALID", "CONSISTENT", "ERROR")


class Invalid(Exception):
    """Rejected content. The argument is always a public reason code."""


class Error(Exception):
    """Invocation, I/O or resource failure."""


def require(condition, reason="schema"):
    if not condition:
        raise Invalid(reason)


def limit(condition):
    if not condition:
        raise Error("limit")


def arguments(args):
    paths = []
    options = {}
    tokens = iter(args)
    for token in tokens:
        if token == "--":
            paths.extend(tokens)
            break
        if not token.startswith("-") or token == "-":
            paths.append(token)
            continue
        name, sep, value = token.partition("=")
        if name not in ("--contract", "--expected-sha256") or name in options:
            raise Error("usage")
        if not sep:
            value = next(tokens, None)
            if value is None or value.startswith("--"):
                raise Error("usage")
        options[name] = value
    expected = options.get("--expected-sha256")
    if len(paths) != 3 or (expected is not None and not re.fullmatch(HASH, expected)):
        raise Error("usage")
    return *paths, options.get("--contract"), expected


def read_file(path, maximum):
    def regular_opener(name, flags):
        # A FIFO must never block verification, even if the path was replaced.
        if not stat.S_ISREG(os.stat(name).st_mode):
            raise Error("io")
        return os.open(name, flags | getattr(os, "O_NONBLOCK", 0))

    with open(path, "rb", opener=regular_opener) as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise Error("io")
        limit(info.st_size <= maximum)
        data = stream.read(maximum + 1)
        limit(len(data) <= maximum)
        return data


def sha256(raw):
    return hashlib.sha256(raw).hexdigest()


def unique_object(pairs):
    obj = {}
    for key, value in pairs:
        require(key not in obj)
        obj[key] = value
    return obj


def reject_number(token):
    raise Invalid("schema")


def small_integer(token):
    # No JSON integer in this schema can exceed six digits in magnitude.
    require(len(token) <= 7)
    return int(token)


def check_depth(raw):
    # Skip escaped characters inside strings before counting containers.
    depth = 0
    quoted = False
    for match in re.finditer(rb'\\.|["{}\[\]]', raw, re.DOTALL):
        token = match[0]
        if token == b'"':
            quoted = not quoted
        elif not quoted:
            if token in (b"{", b"["):
                depth += 1
                limit(depth <= 12)
            elif token in (b"}", b"]"):
                depth -= 1
                require(depth >= 0)
            else:
                raise Invalid("schema")


def fields(obj, names):
    require(type(obj) is dict and obj.keys() == set(names.split()))


def pattern(value, expression):
    require(type(value) is str and re.fullmatch(expression, value))


def integer(value, low, high):
    require(type(value) is int and low <= value <= high)


def indices(values, minimum, maximum, largest):
    require(type(values) is list and minimum <= len(values) <= maximum)
    for value in values:
        integer(value, 1, largest)


def check_side(side):
    fields(side, "hash delimiter decimal group measure keys count sum assignment")
    pattern(side["hash"], HASH)
    require(side["delimiter"] in ("comma", "tab"))
    require(side["decimal"] in ("dot", "comma"))
    require(side["group"] in ("none", "dot", "comma"))
    integer(side["measure"], 1, 512)
    indices(side["keys"], 1, 511, 512)
    require(len(set(side["keys"])) == len(side["keys"]))
    integer(side["count"], 1, MAX_ROWS)
    pattern(side["sum"], UNITS)
    indices(side["assignment"], 1, MAX_ROWS, MAX_ENTRIES)


def certificate(raw):
    check_depth(raw)
    try:
        doc = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_object,
                         parse_int=small_integer, parse_float=reject_number,
                         parse_constant=reject_number)
    except (UnicodeError, json.JSONDecodeError):
        raise Invalid("schema") from None
    # Every permitted key and string value is ASCII, excluding lone surrogates.
    fields(doc, "version engine mode contractHash scale a b entries gap gross")
    integer(doc["version"], 1, 1)
    pattern(doc["engine"], rf"{RELEASE}\.{RELEASE}\.{RELEASE}")
    require(doc["mode"] in ("file", "adhoc"))
    pattern(doc["contractHash"], HASH)
    integer(doc["scale"], 0, 12)
    check_side(doc["a"])
    check_side(doc["b"])
    entries = doc["entries"]
    require(type(entries) is list and 1 <= len(entries) <= MAX_ENTRIES)
    for entry in entries:
        fields(entry, "a b cause delta")
        for name in "ab":
            indices(entry[name], 0, MAX_ROWS, MAX_ROWS)
        require(entry["a"] or entry["b"])
        require(entry["cause"] in CAUSES)
        pattern(entry["delta"], UNITS)
    pattern(doc["gap"], UNITS)
    pattern(doc["gross"], r"0|[1-9][0-9]{0,55}")
    return doc


def records(raw, delimiter):
    """Scan ASCII syntax on bytes. UTF-8 validation includes unused cells."""
    require(b"\0" not in raw, "table")
    pos = 3 if raw.startswith(b"\xef\xbb\xbf") else 0
    separator = b"," if delimiter == "comma" else b"\t"
    unquoted = re.compile(rb'[^"\r\n' + separator + rb']*')
    while pos < len(raw):
        require(raw[pos] not in (10, 13), "table")
        row = []
        while True:
            limit(len(row) < 512)
            if raw.startswith(b'"', pos):
                start = pos + 1
                pos = start
                while True:
                    end = raw.find(b'"', pos)
                    require(end != -1, "table")
                    limit(end - start <= 2 * MIB)
                    pos = end + 1
                    if not raw.startswith(b'"', pos):
                        break
                    pos += 1
                cell = raw[start:end].replace(b'""', b'"')
            else:
                end = unquoted.match(raw, pos).end()
                limit(end - pos <= MIB)
                cell = raw[pos:end]
                pos = end
            limit(len(cell) <= MIB)
            try:
                row.append(cell.decode("utf-8"))
            except UnicodeError:
                raise Invalid("table") from None
            if raw.startswith(separator, pos):
                pos += 1
                continue
            if raw.startswith(b"\r\n", pos):
                pos += 2
            elif raw.startswith(b"\n", pos):
                pos += 1
            else:
                require(pos == len(raw), "table")
            break
        yield row


def amount(text, side, scale):
    value = text.strip(" \t")
    # At most 38 digits, 12 groups, a sign, a decimal point and 12 decimals.
    require(0 < len(value) <= 64, "number")
    negative = value.startswith("-")
    decimal = "." if side["decimal"] == "dot" else ","
    whole, point, fraction = value.removeprefix("-").partition(decimal)
    if point:
        require(1 <= len(fraction) <= scale and re.fullmatch("[0-9]+", fraction), "number")
    if side["group"] != "none":
        group = "." if side["group"] == "dot" else ","
        if group in whole:
            parts = whole.split(group)
            require(1 <= len(parts[0]) <= 3 and all(len(p) == 3 for p in parts[1:]),
                    "number")
            whole = "".join(parts)
    require(re.fullmatch("[0-9]{1,38}", whole), "number")
    units = int(whole + fraction.ljust(scale, "0"))
    return -units if negative else units


def read_table(raw, side, scale):
    rows = records(raw, side["delimiter"])
    header = next(rows, None)
    require(header is not None, "table")
    names = {cell.strip(" \t") for cell in header}
    width = len(header)
    require("" not in names and len(names) == width, "table")
    keys = side["keys"]
    measure = side["measure"]
    require(measure not in keys and max(measure, *keys) <= width, "table")
    require(side["group"] != side["decimal"], "table")
    amounts = []
    for row in rows:
        limit(len(amounts) < MAX_ROWS)
        require(len(row) == width, "table")
        require(all(row[i - 1].strip(" \t") for i in keys), "table")
        amounts.append(amount(row[measure - 1], side, scale))
    limit(len(amounts) > 0)
    require(len(amounts) == side["count"], "table")
    return amounts


def check_partition(doc, amounts):
    assignments = {name: [0] * len(amounts[name]) for name in "ab"}
    previous = (0, 0)
    net = gross = 0
    for entry_id, entry in enumerate(doc["entries"], 1):
        order = tuple(entry[s][0] if entry[s] else MAX_ROWS + 1 for s in "ab")
        require(order > previous, "coverage")
        previous = order
        delta = 0
        for name, sign in (("a", -1), ("b", 1)):
            slots = assignments[name]
            last = 0
            for ref in entry[name]:
                require(last < ref <= len(slots), "coverage")
                last = ref
                require(slots[ref - 1] == 0, "coverage")
                slots[ref - 1] = entry_id
                delta += sign * amounts[name][ref - 1]
        require(str(delta) == entry["delta"], "entry")
        net += delta
        gross += abs(delta)

    for name, slots in assignments.items():
        # Supplied IDs are positive, so equality also rules out unvisited rows.
        require(slots == doc[name]["assignment"], "coverage")
    a, b = sum(amounts["a"]), sum(amounts["b"])
    require(str(a) == doc["a"]["sum"] and str(b) == doc["b"]["sum"], "total")
    require(net == b - a and str(net) == doc["gap"] and str(gross) == doc["gross"],
            "total")


def verify(cert_path, a_path, b_path, contract_path, expected):
    raw = read_file(cert_path, 128 * MIB)
    if expected is not None:
        require(sha256(raw) == expected, "anchor")
    doc = certificate(raw)
    del raw
    if (doc["mode"] == "file") != (contract_path is not None):
        raise Error("usage")
    contract = b"{}" if contract_path is None else read_file(contract_path, MIB)
    require(contract and sha256(contract) == doc["contractHash"], "contract")
    sources = {}
    for name, path in (("a", a_path), ("b", b_path)):
        sources[name] = read_file(path, 64 * MIB)
        require(sha256(sources[name]) == doc[name]["hash"], "input")
    require(len(doc["a"]["keys"]) == len(doc["b"]["keys"]), "table")
    values = {s: read_table(sources.pop(s), doc[s], doc["scale"]) for s in "ab"}
    check_partition(doc, values)
    return (2, "no_anchor") if expected is None else (0, "ok")


def outcome(args):
    try:
        return verify(*arguments(args))
    except Invalid as exc:
        return 1, exc.args[0]
    except Error as exc:
        return 3, exc.args[0]
    except (MemoryError, RecursionError, OverflowError):
        return 3, "limit"
    except (OSError, ValueError):
        return 3, "io"


def main():
    code, reason = outcome(sys.argv[1:])
    message = json.dumps({"result": RESULTS[code], "reason": reason}, separators=(",", ":"))
    sys.stdout.buffer.write(message.encode("utf-8") + b"\n")
    return code


if __name__ == "__main__":
    sys.exit(main())
