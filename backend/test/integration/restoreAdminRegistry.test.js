import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { restoreAdminRegistry } from "../../src/admin/restoreAdminRegistry.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;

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

test("restores a hidden wishlist and preserves its private visibility", async () => {
  const registryId = randomUUID();
  const registries = mongoose.connection.collection("registries");

  await registries.insertOne({
    _id: registryId,
    visibility: "private",
    isHidden: true,
    hiddenReason: "Spam links",
  });

  const result = await restoreAdminRegistry(registryId);
  assert.deepEqual(result, { id: registryId, isHidden: false });

  const wishlist = await registries.findOne({ _id: registryId });
  assert.equal(wishlist.isHidden, false);
  assert.equal(wishlist.hiddenReason, "");
  assert.equal(wishlist.visibility, "private");
  assert.ok(wishlist.updatedAt instanceof Date);
});

test("returns null when the wishlist does not exist", async () => {
  const registryId = randomUUID();

  assert.equal(await restoreAdminRegistry(registryId), null);
  assert.equal(
    await mongoose.connection.collection("registries").countDocuments({ _id: registryId }),
    0
  );
});

test("restore endpoint requires login and keeps the wishlist hidden", async () => {
  const registryId = randomUUID();
  const registries = mongoose.connection.collection("registries");
  await registries.insertOne({ _id: registryId, isHidden: true });

  const app = express();
  app.use("/api/admin", adminRoutes);

  await request(app)
    .patch(`/api/admin/registries/${registryId}/restore`)
    .expect(401);

  const wishlist = await registries.findOne({ _id: registryId });
  assert.equal(wishlist.isHidden, true);
});

test("admin can restore a wishlist and gets 404 for a missing wishlist", async () => {
  const registryId = randomUUID();
  const registries = mongoose.connection.collection("registries");

  await registries.insertOne({
    _id: registryId,
    isHidden: true,
    hiddenReason: "Under review",
    visibility: "linkOnly",
  });

  const app = express();
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const restored = await request(app)
    .patch(`/api/admin/registries/${registryId}/restore`)
    .expect(200);

  assert.deepEqual(restored.body, {
    success: true,
    data: { id: registryId, isHidden: false },
  });

  const wishlist = await registries.findOne({ _id: registryId });
  assert.equal(wishlist.isHidden, false);
  assert.equal(wishlist.hiddenReason, "");
  assert.equal(wishlist.visibility, "linkOnly");

  const missing = await request(app)
    .patch(`/api/admin/registries/${randomUUID()}/restore`)
    .expect(404);

  assert.deepEqual(missing.body, {
    success: false,
    message: "Wishlist not found",
  });
});