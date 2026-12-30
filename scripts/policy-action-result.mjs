// Never log raw subprocess output. A successful process must also supply
// a matching policy decision. Certificate verification has different exits.
export function interpret(child, allow) {
  if (child.error || child.signal || child.stderr || !child.stdout) return "INCONCLUSIVE";
  let report;
  try {
    report = JSON.parse(child.stdout);
  } catch {
    return "INCONCLUSIVE";
  }
  if (child.status === 1 && report?.status === "FAIL") return "FAIL";
  if (
    report?.version !== 1 ||
    report.unresolved !== 0 ||
    !Array.isArray(report.violations) ||
    report.violations.length ||
    !Array.isArray(report.applied)
  )
    return "INCONCLUSIVE";
  if (child.status === 0 && report.status === "PASS" && !report.applied.length) return "PASS";
  if (
    child.status === 2 &&
    report.status === "PASS_WITH_EXCEPTIONS" &&
    report.applied.length &&
    report.applied.every((id) => Number.isInteger(id) && id > 0)
  )
    return allow === true ? "PASS_WITH_EXCEPTIONS" : "PASS_WITH_EXCEPTIONS (blocked)";
  return "INCONCLUSIVE";
}
