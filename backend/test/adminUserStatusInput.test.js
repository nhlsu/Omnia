import test from "node:test";
import assert from "node:assert/strict";
import {
  AdminUserStatusInputError,
  parseAdminUserStatusInput,
} from "../src/adminUserStatusInput.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";


test("trims the suspension reason", () => {
  const result = parseAdminUserStatusInput({
    status: "suspended",
    reason: "  Duplicate account  ",
  });

  assert.deepEqual(result, {
    status: "suspended",
    suspensionReason: "Duplicate account",
  });
});

test("clears the suspension reason when reactivating an account", () => {
  const result = parseAdminUserStatusInput({
    status: "active",
    reason: "Old reason",
  });

  assert.deepEqual(result, { status: "active", suspensionReason: "" });
});

test("rejects a missing or unsupported status", () => {
  for (const input of [undefined, {}, { status: "blocked" }]) {
    assert.throws(() => parseAdminUserStatusInput(input), AdminUserStatusInputError);
  }
});

test("requires a non-empty text reason for suspension", () => {
  for (const reason of [undefined, "   ", 123]) {
    assert.throws(
      () => parseAdminUserStatusInput({ status: "suspended", reason }),
      AdminUserStatusInputError
    );
  }
});

test("accepts 200 characters and rejects 201", () => {
  const reason = "a".repeat(200);
  const result = parseAdminUserStatusInput({ status: "suspended", reason });
  assert.equal(result.suspensionReason, reason);

  assert.throws(
    () => parseAdminUserStatusInput({ status: "suspended", reason: reason + "a" }),
    AdminUserStatusInputError
  );
});