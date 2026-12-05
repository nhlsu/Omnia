import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  AdminSuspensionError,
  updateAdminUserStatus,
} from "../../src/admin/updateAdminUserStatus.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;
let users;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  users = mongoose.connection.collection("users");

  await users.insertMany([
    { id: "u1", name: "Sara", role: "owner", status: "active" },
    { id: "a1", name: "Admin", role: "admin", status: "active" },
  ]);
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("suspends an owner and clears the reason on reactivation", async () => {
  await updateAdminUserStatus("u1", {
    status: "suspended",
    reason: "  Duplicate account  ",
  });

  const suspended = await users.findOne({ id: "u1" });
  assert.equal(suspended.status, "suspended");
  assert.equal(suspended.suspensionReason, "Duplicate account");
  assert.ok(suspended.updatedAt);

  await updateAdminUserStatus("u1", { status: "active" });

  const active = await users.findOne({ id: "u1" });
  assert.equal(active.status, "active");
  assert.equal(active.suspensionReason, "");
});

test("rejects admin suspension and leaves the account unchanged", async () => {
  const beforeUpdate = await users.findOne({ id: "a1" });

  await assert.rejects(
    () => updateAdminUserStatus("a1", {
      status: "suspended",
      reason: "Test reason",
    }),
    AdminSuspensionError
  );

  const afterUpdate = await users.findOne({ id: "a1" });
  assert.deepEqual(afterUpdate, beforeUpdate);
});

test("returns null for a missing user", async () => {
  const result = await updateAdminUserStatus("missing-user", {
    status: "active",
  });

  assert.equal(result, null);
});


test("admin status endpoint handles suspension, reactivation, and invalid requests", async () => {
  await users.insertOne({ id: "u2", role: "owner", status: "active" });

  const app = express();
  app.use(express.json());

  // Simulate a signed-in admin in this test.
  app.use((req, res, next) => {
    req.user = { id: "test-admin", role: "admin", status: "active" };
    next();
  });

  app.use("/api/admin", adminRoutes);

  const ownerUrl = "/api/admin/users/u2/status";

  const suspended = await request(app)
    .patch(ownerUrl)
    .send({ status: "suspended", reason: "Duplicate account" })
    .expect(200);

  assert.deepEqual(suspended.body, {
    success: true,
    data: {
      id: "u2",
      status: "suspended",
      suspensionReason: "Duplicate account",
    },
  });

  const active = await request(app)
    .patch(ownerUrl)
    .send({ status: "active" })
    .expect(200);

  assert.equal(active.body.data.status, "active");
  assert.equal(active.body.data.suspensionReason, "");

  await request(app)
    .patch(ownerUrl)
    .send({ status: "suspended", reason: "  " })
    .expect(400);

  await request(app)
    .patch("/api/admin/users/a1/status")
    .send({ status: "suspended", reason: "Test reason" })
    .expect(403);

  await request(app)
    .patch("/api/admin/users/missing-user/status")
    .send({ status: "active" })
    .expect(404);
});
