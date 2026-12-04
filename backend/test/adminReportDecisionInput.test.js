import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AdminReportDecisionInputError,
  parseAdminReportDecision,
} from "../src/admin/adminReportDecisionInput.js";

test("resolving accepts hide or remove and trims the reason", () => {
  for (const action of ["hide", "remove"]) {
    const result = parseAdminReportDecision({
      decision: "resolved",
      action,
      reason: "  Spam link  ",
    });

    assert.deepEqual(result, {
      decision: "resolved",
      action,
      decisionNote: "Spam link",
    });
  }
});

test("resolving requires a reason and a content action", () => {
  for (const reason of [undefined, "", "   "]) {
    assert.throws(
      () => parseAdminReportDecision({ decision: "resolved", action: "hide", reason }),
      AdminReportDecisionInputError
    );
  }

  assert.throws(
    () => parseAdminReportDecision({ decision: "resolved", action: "none", reason: "Spam" }),
    AdminReportDecisionInputError
  );
});

test("dismissing accepts an optional note and stores none as the action", () => {
  assert.deepEqual(
    parseAdminReportDecision({ decision: "dismissed", action: "" }),
    { decision: "dismissed", action: "none", decisionNote: "" }
  );

  assert.deepEqual(
    parseAdminReportDecision({ decision: "dismissed", reason: "  Reviewed  " }),
    { decision: "dismissed", action: "none", decisionNote: "Reviewed" }
  );
});

test("dismissing rejects actions that change content", () => {
  for (const action of ["hide", "remove"]) {
    assert.throws(
      () => parseAdminReportDecision({ decision: "dismissed", action }),
      AdminReportDecisionInputError
    );
  }
});

test("decision notes accept 200 characters and reject 201 or non-text values", () => {
  const reason = "a".repeat(200);
  assert.equal(
    parseAdminReportDecision({ decision: "dismissed", reason }).decisionNote,
    reason
  );

  for (const invalidReason of ["a".repeat(201), 42]) {
    assert.throws(
      () => parseAdminReportDecision({ decision: "dismissed", reason: invalidReason }),
      AdminReportDecisionInputError
    );
  }
});

test("an unknown decision is rejected", () => {
  assert.throws(
    () => parseAdminReportDecision({ decision: "closed" }),
    AdminReportDecisionInputError
  );
});