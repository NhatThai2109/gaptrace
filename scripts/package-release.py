"""Build and test three separate ZIPs from a clean, locked checkout. Never publish."""
import base64
import hashlib
import json
from pathlib import Path
import platform
import re
import subprocess
import sys
import tempfile
from zipfile import ZipFile, ZipInfo


def output(*cmd, cwd=None, expected=0):
    result = subprocess.run(cmd, cwd=cwd, stdout=subprocess.PIPE, check=False)
    if result.returncode != expected:
        raise SystemExit(f"{cmd[0]} returned {result.returncode}, expected {expected}")
    return result.stdout.decode("utf-8").strip()


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def save_json(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def archive(folder, name, files):
    path = folder / f"{name}.zip"
    with ZipFile(path, "x") as bundle:
        for target, source in sorted(files.items()):
            require(source.is_file() and not source.is_symlink(), f"Bad input: {source}")
            # No machine-specific paths, owners or timestamps in ZIP metadata.
            entry = ZipInfo(f"{name}/{target}")
            entry.create_system = 3
            entry.external_attr = (0o100755 if target == "gaptrace-verify" else 0o100644) << 16
            bundle.writestr(entry, source.read_bytes())
    return path


def inventory(folder):
    # npm can omit CLI libraries also present in devDependencies with --omit=dev.
    bom = json.loads(output("npm", "sbom", "--package-lock-only", "--sbom-format=cyclonedx"))
    # Omit optional random/time fields to allow comparisons from independent builds.
    bom.pop("serialNumber", None)
    bom["metadata"].pop("timestamp", None)
    components = {item["bom-ref"]: item for item in bom["components"]}
    lock = json.loads(Path("package-lock.json").read_text())["packages"]
    # npm uses the checkout directory for the root display name even when
    # the package URL and bom-ref already identify the locked project.
    bom["metadata"]["component"]["name"] = lock[""]["name"]
    for location, pkg in lock.items():
        if "node_modules/" not in location or pkg.get("link"):
            continue
        ident = location.split("node_modules/")[-1] + "@" + pkg["version"]
        expected = {"alg": "SHA-512", "content": base64.b64decode(
            pkg["integrity"].removeprefix("sha512-"), validate=True).hex()}
        require(expected in components.get(ident, {}).get("hashes", []), "Missing inventory: " + ident)
    save_json(folder / "gaptrace.cdx.json", bom)


def smoke(archives):
    with tempfile.TemporaryDirectory(prefix="gaptrace extracted ") as tmp:
        # Only read the ZIPs just created by the explicit file lists below.
        for path in archives:
            with ZipFile(path) as bundle:
                bundle.extractall(tmp)
        cli, verifier, web = (Path(tmp) / path.stem for path in archives)
        node = ["node", "--no-global-search-paths", "./gaptrace.mjs"]
        require(output(*node, "--version", cwd=cli) == f"gaptrace {release} (engine {engine})",
                "Unexpected version")
        ledger = json.loads(output(*node, "run", "samples/offset/a.csv", "samples/offset/b.csv",
                                   "--key", "event_id", "--measure", "amount", cwd=cli))
        require(ledger["totals"]["net"] == "0" and ledger["totals"]["gross"] == "25000",
                "Unexpected totals")
        decision = json.loads(output(*node, "check", "samples/offset/gaptrace.yml", "--certificate",
                                     "claims.json", cwd=cli, expected=1))
        require(decision["status"] == "FAIL", "Unexpected policy result")
        cert = cli / "claims.json"
        require(cert.read_bytes() == (verifier / "samples/offset/certificate.json").read_bytes(),
                "Sample certificate differs")
        check = [sys.executable, "./gaptrace-verify", str(cert), "samples/offset/a.csv", "samples/offset/b.csv",
                 "--contract", "samples/offset/gaptrace.yml"]
        anchor = (verifier / "samples/offset/trusted.sha256").read_text().strip()
        result = json.loads(output(*check, "--expected-sha256", anchor, cwd=verifier))
        require(result["result"] == "VERIFIED", "Independent verification failed")
        altered = json.loads(cert.read_bytes())
        altered["entries"][3]["delta"] = "12501"
        save_json(verifier / "edited.json", altered)
        check[2] = "edited.json"
        invalid = json.loads(output(*check, cwd=verifier, expected=1))
        require(invalid == {"result": "INVALID", "reason": "entry"}, "Edited entry accepted")
        for line in (verifier / "b14-handoff.sha256").read_text().splitlines():
            value, name = line.split("  ", 1)
            require(digest(verifier / name) == value, f"Verifier handoff changed at {name}")
        swap = [sys.executable, "./gaptrace-verify", "samples/equal/reassigned.json",
                "samples/equal/a.csv", "samples/equal/b.csv"]
        unanchored = json.loads(output(*swap, cwd=verifier, expected=2))
        require(unanchored["result"] == "CONSISTENT", "Unexpected unanchored reassignment")
        anchor = (verifier / "samples/equal/trusted.sha256").read_text().strip()
        anchored = json.loads(output(*swap, "--expected-sha256", anchor, cwd=verifier, expected=1))
        require(anchored == {"result": "INVALID", "reason": "anchor"}, "Reassignment accepted")
        for file in web_files:
            require(digest(web / file) == digest(web_files[file]), "Static file mismatch")


if __name__ == "__main__":
    require(len(sys.argv) == 2, "Usage: python3 scripts/package-release.py NEW_DIRECTORY")
    require(not output("git", "status", "--porcelain"), "Use a clean checkout")
    revision = output("git", "rev-parse", "HEAD")
    release = json.loads(Path("package.json").read_text())["version"]
    engine = json.loads(Path("packages/engine/package.json").read_text())["version"]
    require(re.fullmatch(r"\d+\.\d+\.\d+", release), "Invalid release version")
    dest = Path(sys.argv[1]).resolve()
    require(not dest.exists(), "Choose a new destination")
    dest.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run(["npm", "run", "build"], check=True)
    shared = {"LICENSE": Path("LICENSE"), "README.md": Path("docs/downloads.md")}
    samples = {"samples/offset/" + name: Path("fixtures/certificate/v1/offset") / name
               for name in ("a.csv", "b.csv", "gaptrace.yml", "certificate.json", "trusted.sha256")}
    equal = {"samples/equal/" + name: Path("fixtures/certificate/v1/equal") / name
             for name in ("a.csv", "b.csv", "reassigned.json", "certificate.json", "trusted.sha256")}
    web_dist = Path("apps/web/dist")
    web_files = {name: web_dist / name for name in ("index.html", "licenses.txt")}
    for asset in (web_dist / "assets").iterdir():
        require(re.fullmatch(r"(?:index|mark)-[\w-]+\.(?:js|css|svg)", asset.name),
                "Unexpected web asset")
        web_files["assets/" + asset.name] = asset
    require({p.suffix for p in web_files.values()} >= {".js", ".css", ".svg"}, "Missing web assets")
    with tempfile.TemporaryDirectory(dir=dest.parent) as staging:
        folder = Path(staging) / "files"
        folder.mkdir()
        cli = archive(folder, f"gaptrace-cli-{release}", {
            **shared, **samples, "gaptrace.mjs": Path("apps/cli/dist/index.js"),
            "licenses.txt": Path("apps/cli/dist/licenses.txt")})
        verifier = archive(folder, f"gaptrace-verify-{release}", {
            **shared, **samples, **equal, "b14-handoff.sha256": Path("docs/evidence/b14-handoff.sha256"),
            "gaptrace-verify": Path("verifier/gaptrace-verify"),
            "gaptrace_verify.py": Path("verifier/gaptrace_verify.py"),
            "certificate-spec.md": Path("docs/certificate-spec.md"),
            "certificate-v1.schema.json": Path("schemas/certificate-v1.schema.json")})
        web = archive(folder, f"gaptrace-web-{release}", {**web_files, "LICENSE": shared["LICENSE"]})
        smoke([cli, verifier, web])
        inventory(folder)
        require(output("git", "rev-parse", "HEAD") == revision, "HEAD changed")
        require(not output("git", "status", "--porcelain", "--untracked-files=no"), "Sources changed")
        save_json(folder / "build.json", {
            "record": "Unsigned build metadata", "source": "https://github.com/NhatThai2109/gaptrace",
            "commit": revision, "version": release, "engine": engine,
            "node": output("node", "--version"), "npm": output("npm", "--version"),
            "python": platform.python_version(), "system": platform.system(), "arch": platform.machine(),
            "lockfileSha256": digest(Path("package-lock.json")),
            "commands": ["npm ci --ignore-scripts --no-audit --no-fund",
                         "python3 scripts/package-release.py NEW_DIRECTORY"],
            "sha256": {file.name: digest(file) for file in folder.iterdir()}})
        sums = "".join(f"{digest(f)}  {f.name}\n" for f in sorted(folder.iterdir()))
        (folder / "SHA256SUMS").write_text(sums, encoding="utf-8")
        folder.rename(dest)
    print(f"Verified standalone CLI, verifier and web assets for {revision}\n{sums}")
