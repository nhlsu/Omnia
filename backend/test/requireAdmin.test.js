import test from "node:test";
import assert from "node:assert/strict";
import { requireAdmin } from "../src/admin/requireAdmin.js";

const cases = [
  ["requires login", undefined, 401],
  ["blocks an owner", { role: "owner", status: "active" }, 403],
  ["blocks a suspended admin", { role: "admin", status: "suspended" }, 403],
  ["allows an active admin", { role: "admin", status: "active" }, 200],
];

for (const [name, user, expectedStatus] of cases) {
  test(name, () => {
    let continued = false;
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json() {},
    };

    requireAdmin({ user }, res, () => {
      continued = true;
    });

    assert.equal(res.statusCode, expectedStatus);
    assert.equal(continued, expectedStatus === 200);
  });
}