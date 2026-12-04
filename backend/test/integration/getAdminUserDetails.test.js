import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { getAdminUserDetails } from "../../src/getAdminUserDetails.js";
import express from "express";
import request from "supertest";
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
  } 
  
  
  finally {
    try {
      await mongoose.disconnect();
    } finally {
      await mongo.stop();
    }
  }
});