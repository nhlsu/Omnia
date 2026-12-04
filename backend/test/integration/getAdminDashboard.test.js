import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { getAdminDashboard } from "../../src/admin/getAdminDashboard.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;
const db = mongoose.connection;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("counts platform records and returns only the three newest open reports", async () => {
  await db.collection("users").insertMany([{ _id: "u1" }, { _id: "u2" }]);
  await db.collection("registries").insertOne({ _id: "w1", name: "Graduation" });
  await db.collection("gifts").insertMany([
    { _id: "g1", name: "Tea set" },
    { _id: "g2", name: "Desk lamp" },
    { _id: "g3", name: "Coffee maker" },
  ]);

  await db.collection("supportedStores").insertMany([
    { name: "Store A", domain: "store-a.example", isActive: true },
    { name: "Store B", domain: "store-b.example", isActive: false },
  ]);
  await db.collection("occasionTypes").insertMany([
    { name: "Wedding", isActive: true },
    { name: "Birthday", isActive: true },
    { name: "Graduation", isActive: false },
  ]);

  const reports = ["open", "open", "open", "open", "resolved", "dismissed"]
    .map((status, index) => ({
      _id: `r${index + 1}`,
      registryId: "w1",
      type: "registry",
      reason: "spam",
      status,
      createdAt: new Date(Date.UTC(2026, 11, index + 1)),
    }));

  await db.collection("reports").insertMany(reports);

  const dashboard = await getAdminDashboard();

  assert.deepEqual(dashboard.counts, {
    users: 2,
    wishlists: 1,
    giftItems: 3,
    openReports: 4,
    activeStores: 1,
    activeOccasionTypes: 2,
  });

  assert.deepEqual(
    dashboard.recentReports.map((report) => report.id),
    ["r4", "r3", "r2"]
  );
  assert.equal(dashboard.recentReports[0].reportedContent, "Graduation");
});

test("dashboard requires login", async () => {
  const app = express();
  app.use("/api/admin", adminRoutes);

  await request(app)
    .get("/api/admin/dashboard")
    .expect(401);
});

test("admin can retrieve dashboard counts and recent reports", async () => {
  const app = express();
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const response = await request(app)
    .get("/api/admin/dashboard")
    .expect(200);

  assert.equal(response.body.success, true);

  const expected = await getAdminDashboard();
  assert.deepEqual(response.body.data.counts, expected.counts);
  assert.deepEqual(
    response.body.data.recentReports.map((report) => report.id),
    expected.recentReports.map((report) => report.id)
  );
});