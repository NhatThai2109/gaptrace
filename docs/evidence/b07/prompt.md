# B07 · Detector builder

Work independently in the assigned detached checkout. No other checkout, network, nested agents or commits. Read AGENTS.md, docs/evidence/STATUS.md, the sign rule in docs/adr/001-assignment.md, .codex/agents/detector-builder.toml, tests/sign.test.ts, packages/engine/src/sign.ts and the KeyGroup type in packages/engine/src/identity.ts. Only the detector body and parameter names in packages/engine/src/sign.ts may change. Keep the signature and all test inputs and expectations fixed.

1. Run `node docs/evidence/b07/measure.mjs before` on the unmodified checkout. Expect failing behavior assertions. Stop if the suite cannot run.
2. Implement isSignPair for exact nonzero opposite amounts at a shared integer scale. Require individual postings with exactly one row on each side and no collision or repeated key. Aggregate comparisons and ambiguous leftovers must abstain. Use strict TypeScript, exact bigint operations and no mutation. Do not infer business intent.
3. Run `node docs/evidence/b07/measure.mjs first` immediately after editing, before any other verification. Expect all detector tests to pass. If behavior assertions fail, one correction is allowed. Run `node docs/evidence/b07/measure.mjs retry` once in that case. Never overwrite an earlier result. Stop if the interface blocks you.
4. Report assigned directory name, file changed, baseline and first pass counts, any correction and result, usage if visible and known limits. Leave your edit for inspection.

The commands run only the detector tests. Their logs and diffs go under ignored test-results/. The lead handles integration and all Git writes.
