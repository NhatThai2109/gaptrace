# Decision log

## 27 December 2026 · Evidence for the problem

The owner asked for difficult public examples when personal cases were unavailable. We replaced the planned interview anecdotes with [source-linked failure modes and synthetic cases](../01-understand.md). Personal investigation time, savings and the owner's usual spreadsheet workflow remain unknown. An actual timed trial requires fresh cases.

## 27 December 2026 · Codex in Orca

The owner confirmed Codex in Orca and requested Codex only. The exact integration type is unknown. The owner's screenshot shows GPT-6.3-Astra selected with Ultra. A picker selection is evidence of an option, with no guarantee about a particular execution.

| Work | Requested setting | Reason or open point |
|---|---|---|
| Stage 2 planning | GPT-6.3-Astra · Ultra | The owner requested extra effort when choosing scope and evaluating competing designs. |
| Architecture, algorithms, review and programming | GPT-6.3-Astra · High | The owner raised effort for decisions that affect correctness and chose the same model for implementation. Use High for dedicated sessions. |
| Test runs | GPT-6.1-Sol · High | The owner chose the model. We retained the QA role's prior High effort as a working assumption. |
| Read-only research and evidence | GPT-6.2-Sol · Medium and GPT-6-Luna · High, respectively | Keep the original roles for bounded lookups and clerical work. |

The [original defaults](../CHALLENGE_BRIEF.md) remain in the preserved brief. The new choices govern routine work. Revisit the comparison pair and independent verifier model before Build so the experiments stay meaningful and within budget. The lead cannot change the owner's selection.

## 27 December 2026 · Subagent count

The [official reference](https://learn.chatgpt.com/docs/agent-configuration/subagents.md#global-settings) counts spawned threads separately from the primary. The [project setting](../../.codex/config.toml) is therefore 2 to enforce the intended limit of a lead and two concurrent helpers. The brief's example used 3. The [model reference](https://learn.chatgpt.com/docs/models.md) and available session model list were checked before delegating. Automatic loading by Orca remains unverified.

## Open decision · Product name

An unrelated [PyPI project](https://pypi.org/project/gaptrace/) uses the same command. [Naming notes](../research/alternatives.md#working-name) propose TallyWitness for consideration. The owner has not authorized a rename.
