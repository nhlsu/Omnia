import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { decideAdminReport } from "../../src/admin/decideAdminReport.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;
const db = mongoose.connection;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("hides the wishlist and records the admin decision", async () => {
  await db.collection("registries").insertOne({
    _id: "w1", visibility: "linkOnly", isHidden: false,
  });
  await db.collection("reports").insertOne({
    _id: "r1", type: "registry", registryId: "w1", status: "open",
  });

  await decideAdminReport("r1", {
    decision: "resolved", action: "hide", reason: "  Spam links  ",
  }, "admin-1");

  const wishlist = await db.collection("registries").findOne({ _id: "w1" });
  assert.equal(wishlist.isHidden, true);
  assert.equal(wishlist.hiddenReason, "Spam links");
  assert.equal(wishlist.visibility, "linkOnly");

  const report = await db.collection("reports").findOne({ _id: "r1" });
  assert.equal(report.status, "resolved");
  assert.equal(report.action, "hide");
  assert.equal(report.decisionNote, "Spam links");
  assert.equal(report.reviewedBy, "admin-1");
  assert.ok(report.reviewedAt instanceof Date);
});

test("removes only the reported gift and its related records", async () => {
  await db.collection("gifts").insertMany([
    { _id: "g1", name: "Coffee maker" },
    { _id: "g2", name: "Tea set" },
  ]);
  await db.collection("reports").insertOne({
    _id: "r2", type: "gift", giftId: "g1", status: "open",
  });

  const relatedCollections = ["reservations", "contributions", "notes"];
  for (const name of relatedCollections) {
    await db.collection(name).insertMany([{ giftId: "g1" }, { giftId: "g2" }]);
  }

  await decideAdminReport("r2", {
    decision: "resolved", action: "remove", reason: "Reported spam",
  }, "admin-1");

  assert.equal(await db.collection("gifts").countDocuments({ _id: "g1" }), 0);
  assert.equal(await db.collection("gifts").countDocuments({ _id: "g2" }), 1);

  for (const name of relatedCollections) {
    assert.equal(await db.collection(name).countDocuments({ giftId: "g1" }), 0);
    assert.equal(await db.collection(name).countDocuments({ giftId: "g2" }), 1);
  }

  const report = await db.collection("reports").findOne({ _id: "r2" });
  assert.equal(report.status, "resolved");
  assert.equal(report.action, "remove");
  assert.equal(report.reportedContent, "Coffee maker");
});

test("rolls back gift removal if saving the review fails", async () => {
  await db.collection("gifts").insertOne({ _id: "g3", name: "Vase" });
  await db.collection("notes").insertOne({ giftId: "g3" });
  await db.collection("reports").insertOne({
    _id: "r3", type: "gift", giftId: "g3", status: "open",
  });

  // In this test database, reject the final update that closes the report.
  await db.db.command({
    collMod: "reports",
    validator: { status: { $ne: "resolved" } },
  });

  try {
    await assert.rejects(
      () => decideAdminReport("r3", {
        decision: "resolved", action: "remove", reason: "Spam",
      }, "admin-1"),
      { code: 121 }
    );
  } finally {
    await db.db.command({ collMod: "reports", validator: {} });
  }

  assert.equal(await db.collection("gifts").countDocuments({ _id: "g3" }), 1);
  assert.equal(await db.collection("notes").countDocuments({ giftId: "g3" }), 1);

  const report = await db.collection("reports").findOne({ _id: "r3" });
  assert.equal(report.status, "open");
});

test("admin can dismiss a report once without removing its gift", async () => {
  await db.collection("gifts").insertOne({
    _id: "g4", name: "Desk lamp",
  });
  await db.collection("reports").insertOne({
    _id: "r4", type: "gift", giftId: "g4", status: "open",
  });

  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const path = "/api/admin/reports/r4/decision";
  const dismissed = await request(app)
    .patch(path)
    .send({ decision: "dismissed", action: "", reason: "  Reviewed  " })
    .expect(200);

  assert.equal(dismissed.body.success, true);
  assert.equal(dismissed.body.data.status, "dismissed");

  await request(app)
    .patch(path)
    .send({ decision: "resolved", action: "remove", reason: "Second review" })
    .expect(409);

  const report = await db.collection("reports").findOne({ _id: "r4" });
  assert.equal(report.status, "dismissed");
  assert.equal(report.action, "none");
  assert.equal(report.decisionNote, "Reviewed");
  assert.equal(report.reviewedBy, "admin-1");
  assert.equal(await db.collection("gifts").countDocuments({ _id: "g4" }), 1);
});