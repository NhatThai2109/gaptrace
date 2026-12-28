# GapTrace working agreement

Read this file, `docs/evidence/STATUS.md`, and only the relevant parts of `docs/CHALLENGE_BRIEF.md` and `docs/evidence/DECISIONS.md`. Use Vietnamese with the owner and English in the repository. Use Codex only. Never include personal details, account screenshots, private exports or secrets.

## Workflow

- Work on one approved task in one stage. At every gate give proof, open risks and the next step, ask for remaining allowance and wait for `GO`. No implementation until Plan approval.
- Use one issue per task and a feature branch and PR per coherent change. Keep meaningful conventional commits. Only the lead commits. The owner merges. The public repository and first push were authorized. Ask before releases, new integrations, secrets, costs or other irreversible actions.
- Check the current official index at `https://learn.chatgpt.com/llms.txt` before using a new Codex feature. Do not assume availability. Prefer the model choices in the decision log. Record unknown execution settings as unknown.
- Keep an actual failing behavior test before each engine change. Verify the targeted fix, then run the full suite once before the PR. After two failures of the same fix, record findings and propose another approach.

## Commands

Run `git status --short --branch` and `git diff --check` before handoff. For planning arithmetic, use the shell blocks in `docs/evidence/CASE_CHECKS.md` and `docs/adversarial-cases.md`.

- Use the Node version in `.nvmrc`. Install at the root with `npm ci --ignore-scripts --no-audit --no-fund`.
- Target one file with `npm test -- tests/workspace.test.ts` or replace its path. Use `npm run test:boundary` after import or compiler changes.
- Before a PR, run `npm run check` once. It includes lint, strict type checks, boundary tests, Vitest, both builds, smoke tests and Playwright in headless Chrome. Repeat browser cases with `npm run test:browser` after a build. Use `npm run preview` for the local static worksheet.
- Keep engine sources under `packages/engine/src`. Use relative module specifiers with a .js suffix for local TypeScript files. Both hosts import the engine through its workspace name.
- Update status, model log, evidence links, failures, and decisions. Report actual results and limitations. Do not invent duration, savings or benchmark data.

## Boundaries and delegation

One strict TypeScript engine serves the worker and CLI. Keep DOM, Node, filesystem, network and rendering outside it. Use scaled integers and lossless strings. Never upload input data, execute cell text, or mutate original files. The independent verifier is built only in a fresh isolated session with the specification, schema and samples. Never delegate its implementation to a subagent.

Use the six scoped roles in `.codex/agents/` for justified multi-file work only. Delegate only for cheaper execution, noisy output or independence. Supply the goal, allowed reads and writes, proving command and expected answer. Never forward the full brief or chat. Maximum two helpers at once, no nested agents, one writer per tree, concurrent reads only. Use separate worktrees for parallel implementation. Avoid tiny or conversation-dependent handoffs. Check status after read-only tasks, review the diff and rerun the narrow check. Allow one retry. Log the model, effort, outcome and value of every handoff.

## Code Review Rules

- Block double counting, lost rows, silent zeros, float money, asymmetric pairing, order-dependent causes or an unverified repair prediction. Check net and gross, including zero-net alerts.
- Challenge unsupported business claims. Distinguish located, explained and unresolved entries. Distinguish certificate consistency, trusted bytes and policy outcome.
- Block unsafe CSV exports, disclosure through reports, unapproved requests, weak workflow permissions and misleading evidence. Check accessibility and regressions. Prioritize reproducible findings with severity, file locations and a minimal example.
