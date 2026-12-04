import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AdminOccasionTypeInputError,
  parseAdminOccasionTypeInput,
} from "../src/admin/adminOccasionTypeInput.js";

test("trims the occasion name and preserves inactive status", () => {
  const result = parseAdminOccasionTypeInput({
    name: "  Graduation  ",
    isActive: false,
  });

  assert.deepEqual(result, { name: "Graduation", isActive: false });
});

test("accepts names at the 2 and 30 character limits", () => {
  for (const name of ["AB", "a".repeat(30)]) {
    const result = parseAdminOccasionTypeInput({ name, isActive: true });
    assert.deepEqual(result, { name, isActive: true });
  }
});

test("rejects names outside the limits after trimming", () => {
  for (const name of ["   ", " A ", "a".repeat(31), null]) {
    assert.throws(
      () => parseAdminOccasionTypeInput({ name, isActive: true }),
      AdminOccasionTypeInputError
    );
  }
});

test("requires a boolean active status", () => {
  for (const isActive of [undefined, "false", 0]) {
    assert.throws(
      () => parseAdminOccasionTypeInput({ name: "Wedding", isActive }),
      AdminOccasionTypeInputError
    );
  }
});