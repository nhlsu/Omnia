import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import OccasionType from "../../src/models/OccasionType.js";
import {
  addAdminOccasionType,
  AdminOccasionTypeConflictError,
} from "../../src/addAdminOccasionType.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await OccasionType.init();
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("saves a new occasion with a trimmed name and active status", async () => {
  const occasion = await addAdminOccasionType({ name: "  Graduation  " });

  assert.equal(typeof occasion.id, "string");

  const saved = await OccasionType.findById(occasion.id).lean();
  assert.ok(saved);
  assert.equal(saved.name, "Graduation");
  assert.equal(saved.isActive, true);
});

test("rejects a duplicate occasion name regardless of case", async () => {
  await addAdminOccasionType({ name: "Wedding" });

  await assert.rejects(
    () => addAdminOccasionType({ name: "  wedding  " }),
    AdminOccasionTypeConflictError
  );

  const count = await OccasionType.countDocuments({ name: /^wedding$/i });
  assert.equal(count, 1);
});

test("adding an occasion type requires login", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);

  await request(app)
    .post("/api/admin/occasion-types")
    .send({ name: "Guest event" })
    .expect(401);

  assert.equal(await OccasionType.countDocuments({ name: "Guest event" }), 0);
});

test("admin gets 201 for a new occasion, 400 for invalid input and 409 for a duplicate", async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const path = "/api/admin/occasion-types";
  const created = await request(app)
    .post(path)
    .send({ name: "  Birthday  " })
    .expect(201);

  assert.equal(created.body.success, true);
  assert.equal(typeof created.body.data.id, "string");
  assert.equal(created.body.data.name, "Birthday");
  assert.equal(created.body.data.isActive, true);

  const invalid = await request(app)
    .post(path)
    .send({ name: " A " })
    .expect(400);

  assert.equal(invalid.body.success, false);

  const duplicate = await request(app)
    .post(path)
    .send({ name: "birthday" })
    .expect(409);

  assert.equal(duplicate.body.success, false);
  assert.equal(duplicate.body.message, "This occasion type already exists.");
  assert.equal(await OccasionType.countDocuments({ name: /^birthday$/i }), 1);
});

