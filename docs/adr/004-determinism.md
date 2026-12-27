# ADR 004 · Deterministic rules without a runtime LLM

**Proposed for v1.** A reviewer needs to trace a result from files and settings. Apply versioned rules with fixed precedence and thresholds. Emit templated statements, evidence counts, notes and SQL examples. No model call, account, remote inference, API key, random matching or hidden wall clock participates in a run.

Pin dependencies and rule versions. Record the resolved mapping, scale, policies and explicit as-of date in the local run report. Retain exact input bytes for the session. Avoid host locale and local time. Use UTC instants with explicit offsets. Version the normalization behavior and exercise Unicode cases in both hosts. Keep certificate serialization separate from display sorting.

Codex supports development and review. A separate standard-library checker independently validates the accounting claims from the written format. A second program cannot determine the real business cause from the totals.

**Cost.** Novel patterns may stay unresolved. Each new detector needs evidence and a negative control before it can affect explanations.
