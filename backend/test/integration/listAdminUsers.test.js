import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { listAdminUsers } from "../../src/listAdminUsers.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

test("admin search returns matching users with their own wishlist counts", async () => {
  const mongo = await MongoMemoryServer.create();

  try {
    await mongoose.connect(mongo.getUri());
    const users = mongoose.connection.collection("users");
    const registries = mongoose.connection.collection("registries");

    await users.insertMany([
      { id: "u1", name: "Sara", email: "sara@example.com", status: "active" },
      { id: "u2", name: "Lina", email: "lina@example.com", status: "active" },
      { id: "u3", name: "Maha", email: "maha@example.com", status: "active" },
    ]);

    await registries.insertMany([
      { ownerId: "u1" },
      { ownerId: "u1" },
      { ownerId: "u2" },
    ]);

    const results = await listAdminUsers({ search: "SARA" });
    assert.equal(results.length, 1);
    assert.equal(results[0].id, "u1");
    assert.equal(results[0].registries, 2);

    const [maha] = await listAdminUsers({ search: "maha@example.com" });
    assert.equal(maha.registries, 0);
  } finally {
    try {
      await mongoose.disconnect();
    } finally {
      await mongo.stop();
    }
  }
});