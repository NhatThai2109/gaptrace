import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  writeFileSync,
} from "node:fs";
import { MAX_SOURCE_BYTES } from "@gaptrace/engine";
import { MAX_CONTRACT_BYTES } from "../../shared/compare.js";
import { Rejection } from "./flags.js";

type Side = "a" | "b";

export function snapshot(path: string, side: Side | "contract") {
  const label = side === "contract" ? "contract" : side.toUpperCase();
  const limit = side === "contract" ? MAX_CONTRACT_BYTES : MAX_SOURCE_BYTES;
  try {
    if (!lstatSync(path).isFile()) throw new Rejection(`regular_file_required · file ${label}`);
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile()) throw new Rejection(`regular_file_required · file ${label}`);
      if (side === "contract" && !stat.size) throw new Rejection("empty_contract");
      if (stat.size > limit)
        throw new Rejection(`source_too_large · file ${label} · maximum ${limit / 1048576} MiB`);
      // Bound the allocation even if the source grows during the read.
      const data = new Uint8Array(stat.size + 1);
      let total = 0;
      while (total < data.length) {
        const n = readSync(fd, data, total, data.length - total, null);
        if (!n) break;
        total += n;
      }
      if (total !== stat.size || fstatSync(fd).mtimeMs !== stat.mtimeMs)
        throw new Rejection(`source_changed · file ${label}. Retry with a stable export.`);
      return { data: data.subarray(0, total), dev: stat.dev, ino: stat.ino };
    } finally {
      closeSync(fd);
    }
  } catch (err) {
    if (err instanceof Rejection) throw err;
    throw new Rejection(`read_failed · file ${label}. Check the path and access rights.`);
  }
}

export function bytes(path: string, side: Side | "contract") {
  return snapshot(path, side).data;
}

export function save(path: string, output: string) {
  try {
    writeFileSync(path, output, { flag: "wx", mode: 0o600 });
  } catch {
    throw new Rejection("write_failed. Choose a new file in a writable directory.");
  }
}
