import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  AdminReportFilterError,
  listAdminReports,
} from "../../src/admin/listAdminReports.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const db = mongoose.connection;

  await db.collection("gifts").insertOne({ id: "g1", name: "Tea set" });
  await db.collection("registries").insertOne({ id: "w1", name: "Graduation" });

  await db.collection("reports").insertMany([
    {
      id: "r1", status: "open", targetType: "registry", targetId: "w1",
      reason: "Spam", createdAt: "2026-12-01",
    },
    {
      id: "r2", status: "open", giftId: "g1",
      reportedContent: "Old gift name", reason: "Spam", createdAt: "2026-12-03",
    },
    {
      id: "r3", status: "resolved", targetType: "gift", targetId: "deleted-gift",
      reportedContent: "Coffee maker", reason: "Spam", createdAt: "2026-12-04",
    },
    {
      id: "r4", status: "dismissed", registryId: "w1",
      reason: "Other", createdAt: "2026-12-02",
    },
  ]);
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("lists open reports newest first with current content names", async () => {
  const reports = await listAdminReports();

  assert.deepEqual(reports.map((report) => report.id), ["r2", "r1"]);
  assert.deepEqual(reports[0], {
    id: "r2",
    reportedContent: "Tea set",
    type: "Gift item",
    reason: "Spam",
    createdAt: "2026-12-03",
    status: "Open",
  });
  assert.equal(reports[1].reportedContent, "Graduation");
  assert.equal(reports[1].type, "Wishlist");
});

test("lists resolved and dismissed reports and keeps deleted content names", async () => {
  const reports = await listAdminReports("Closed");

  assert.deepEqual(reports.map((report) => report.id), ["r3", "r4"]);
  assert.deepEqual(reports.map((report) => report.status), ["Closed", "Closed"]);
  assert.equal(reports[0].reportedContent, "Coffee maker");
  assert.equal(reports[1].reportedContent, "Graduation");
});

test("rejects an unknown report filter", async () => {
  await assert.rejects(() => listAdminReports("Other"), AdminReportFilterError);
});

test("reports endpoint requires login", async () => {
  const app = express();
  app.use("/api/admin", adminRoutes);

  await request(app)
    .get("/api/admin/reports")
    .expect(401);
});

test("admin can list open and closed reports and gets 400 for an invalid filter", async () => {
  const app = express();

  // Simulate a signed-in admin in this test.
  app.use((req, res, next) => {
    req.user = { id: "test-admin", role: "admin", status: "active" };
    next();
  });

  app.use("/api/admin", adminRoutes);

  const open = await request(app)
    .get("/api/admin/reports")
    .expect(200);

  assert.equal(open.body.success, true);
  assert.deepEqual(open.body.data.map((report) => report.id), ["r2", "r1"]);

  const closed = await request(app)
    .get("/api/admin/reports")
    .query({ filter: "Closed" })
    .expect(200);

  assert.equal(closed.body.success, true);
  assert.deepEqual(closed.body.data.map((report) => report.id), ["r3", "r4"]);

  const invalid = await request(app)
    .get("/api/admin/reports")
    .query({ filter: "Other" })
    .expect(400);

  assert.deepEqual(invalid.body, {
    success: false,
    message: "Report filter must be Open or Closed.",
  });
});