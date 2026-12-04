import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { getAdminReportDetails } from "../../src/getAdminReportDetails.js";

let mongo;
const reportId = randomUUID();
const giftId = randomUUID();
const registryId = randomUUID();

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const db = mongoose.connection;

  await db.collection("registries").insertOne({
    _id: registryId,
    name: "Graduation wishlist",
    visibility: "public",
    isHidden: false,
  });

  await db.collection("gifts").insertOne({
    _id: giftId,
    registryId,
    name: "Coffee maker",
    priceHalalas: 4500,
  });

  await db.collection("reports").insertOne({
    _id: reportId,
    registryId,
    giftId,
    type: "gift",
    reason: "spam",
    details: "The product link leads to an unrelated page.",
    status: "dismissed",
    action: "none",
    decisionNote: "Reviewed the product link.",
    reviewedBy: "test-admin",
    reviewedAt: new Date("2026-12-04T10:00:00Z"),
  });
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("loads a UUID report with its gift, registry and review decision", async () => {
  const report = await getAdminReportDetails(reportId);

  assert.ok(report);
  assert.equal(report.id, reportId);
  assert.equal(report.giftId, giftId);
  assert.equal(report.registryId, registryId);
  assert.equal(report.reportedContent, "Coffee maker");
  assert.equal(report.type, "Gift item");
  assert.equal(report.priceHalalas, 4500);
  assert.equal(report.visibility, "public");
  assert.equal(report.details, "The product link leads to an unrelated page.");
  assert.equal(report.status, "Closed");
  assert.equal(report.decision, "dismissed");
  assert.equal(report.decisionNote, "Reviewed the product link.");
  assert.equal(report.reviewedBy, "test-admin");
  assert.deepEqual(report.reviewedAt, new Date("2026-12-04T10:00:00Z"));
});

test("returns null when the report does not exist", async () => {
  const report = await getAdminReportDetails(randomUUID());

  assert.equal(report, null);
});
