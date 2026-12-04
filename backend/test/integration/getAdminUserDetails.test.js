import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { getAdminUserDetails } from "../../src/admin/getAdminUserDetails.js";
import adminRoutes from "../../src/routes/adminRoutes.js";

test("admin user details count only the user's own wishlists and gifts", async () => {
  const mongo = await MongoMemoryServer.create();

  try {
    await mongoose.connect(mongo.getUri());
    const db = mongoose.connection;

    await db.collection("users").insertMany([
      { id: "u1", name: "Sara", role: "owner", status: "active" },
      { id: "u2", name: "Lina", role: "owner", status: "active" },
    ]);

    await db.collection("registries").insertMany([
      { id: "r1", ownerId: "u1" },
      { id: "r2", ownerId: "u1" },
      { id: "r3", ownerId: "u2" },
    ]);

    await db.collection("gifts").insertMany([
      { registryId: "r1" },
      { registryId: "r1" },
      { registryId: "r2" },
      { registryId: "r3" },
    ]);

    const sara = await getAdminUserDetails("u1");
    assert.equal(sara.name, "Sara");
    assert.equal(sara.registries, 2);
    assert.equal(sara.gifts, 3);

    const lina = await getAdminUserDetails("u2");
    assert.equal(lina.name, "Lina");
    assert.equal(lina.registries, 1);
    assert.equal(lina.gifts, 1);

    assert.equal(await getAdminUserDetails("missing-user"), null);

    const app = express();

    // Simulate a signed-in admin in this test.
    app.use((req, res, next) => {
      req.user = { id: "test-admin", role: "admin", status: "active" };
      next();
    });

    app.use("/api/admin", adminRoutes);

    const found = await request(app)
      .get("/api/admin/users/u1")
      .expect(200);

    assert.equal(found.body.success, true);
    assert.equal(found.body.data.id, "u1");
    assert.equal(found.body.data.name, "Sara");
    assert.equal(found.body.data.registries, 2);
    assert.equal(found.body.data.gifts, 3);

    const missing = await request(app)
      .get("/api/admin/users/missing-user")
      .expect(404);

    assert.deepEqual(missing.body, {
      success: false,
      message: "User not found",
    });
  } finally {
    try {
      await mongoose.disconnect();
    } finally {
      await mongo.stop();
    }
  }
});
