export class AdminReportDecisionInputError extends Error {}

export function parseAdminReportDecision(input) {
  const { decision, action, reason = "" } = input ?? {};

  if (decision !== "resolved" && decision !== "dismissed") {
    throw new AdminReportDecisionInputError(
      "Decision must be resolved or dismissed."
    );
  }

  if (typeof reason !== "string" || reason.length > 200) {
    throw new AdminReportDecisionInputError(
      "Decision note must be text of at most 200 characters."
    );
  }

  const decisionNote = reason.trim();

  if (decision === "dismissed") {
    if (action !== undefined && action !== "" && action !== "none") {
      throw new AdminReportDecisionInputError(
        "Dismissing a report cannot hide or remove content."
      );
    }

    return { decision, action: "none", decisionNote };
  }

  if (action !== "hide" && action !== "remove") {
    throw new AdminReportDecisionInputError(
      "Choose hide or remove to resolve the report."
    );
  }

  if (!decisionNote) {
    throw new AdminReportDecisionInputError(
      "A reason is required to resolve the report."
    );
  }

  return { decision, action, decisionNote };
}