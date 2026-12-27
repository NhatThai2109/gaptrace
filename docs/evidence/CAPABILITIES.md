# Capability inventory

## Evidence from Understand

| Capability | Problem and fit | Evidence and status |
|---|---|---|
| Web research in Codex | No personal examples available. Public reports supplied reproducible failure modes. | Used · [sources and examples](../01-understand.md) |
| Parallel read-only scouts | Review multiple repositories and current configuration guidance without mixing long source extracts. The second lookup partly duplicated work. | Used · [run notes](MODEL_LOG.md), [comparison](../research/alternatives.md) and [settings rationale](DECISIONS.md) |
| Scoped QA | Run a fixed calculation on ten files with no edits. Useful first check, cheap to repeat directly. | Used · [observed results](CASE_CHECKS.md) and [run notes](MODEL_LOG.md) |
| Evidence clerk | Assemble four linked records. Lead review corrected omissions. | Used · [run notes](MODEL_LOG.md) and [index](README.md) |
| Automatic custom agent discovery | Apply [role files](../../.codex/agents/) without manually reading them. Scoped runs used explicit settings. | Planned · automatic loading in Orca unverified |

## Planned work

| Capability | Intended use | Status |
|---|---|---|
| AGENTS.md | Share engine invariants and review rules across sessions. | Planned |
| Plan before implementation | Get owner agreement on the scope, architecture and trade-offs. | Planned |
| Repository skills | Reuse detector and evidence procedures after proving them manually. | Planned |
| Worktrees | Isolate the [model comparison](MODEL_COMPARISON.md). | Planned |
| Hooks | Guard against committing private exports. | Planned |
| Browser checks | Check small screens, keyboard access and local processing. | Planned |
| `@codex review` | Obtain separate findings on behavior changes. | Planned |
| Scheduled task | Review CI and dependency maintenance each week. | Planned |
| GitHub Actions | Test, deploy, benchmark and exercise reconciliation gates. | Planned |
