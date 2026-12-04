import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import SupportedStore from "../../src/models/SupportedStore.js";
import { addAdminStore, AdminStoreConflictError } from "../../src/addAdminStore.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await SupportedStore.init();
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("saves a new store with a clean domain and active status", async () => {
  const store = await addAdminStore({
    name: " IKEA ",
    domain: "https://www.IKEA.com/",
  });

  const saved = await SupportedStore.findById(store.id).lean();
  assert.ok(saved);
  assert.equal(saved.name, "IKEA");
  assert.equal(saved.domain, "ikea.com");
  assert.equal(saved.isActive, true);
});

test("rejects a duplicate name even when the domain is different", async () => {
  await addAdminStore({ name: "Jarir", domain: "jarir.com" });

  await assert.rejects(
    () => addAdminStore({ name: "jarir", domain: "another-store.com" }),
    AdminStoreConflictError
  );
});

test("rejects a duplicate domain after normalization", async () => {
  await addAdminStore({ name: "Extra", domain: "extra.com" });

  await assert.rejects(
    () => addAdminStore({
      name: "Another shop",
      domain: "https://www.EXTRA.com/",
    }),
    AdminStoreConflictError
  );
});

test("adding a store requires login", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);

  await request(app)
    .post("/api/admin/stores")
    .send({ name: "Guest shop", domain: "guest-shop.com" })
    .expect(401);

  assert.equal(await SupportedStore.countDocuments({ domain: "guest-shop.com" }), 0);
});

test("admin gets 201 for a new store, 409 for a duplicate and 400 for invalid input", async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const path = "/api/admin/stores";
  const created = await request(app)
    .post(path)
    .send({ name: "  Noon  ", domain: "https://www.NOON.com/" })
    .expect(201);

  assert.equal(created.body.success, true);
  assert.equal(typeof created.body.data.id, "string");
  assert.equal(created.body.data.name, "Noon");
  assert.equal(created.body.data.domain, "noon.com");
  assert.equal(created.body.data.isActive, true);

  const duplicate = await request(app)
    .post(path)
    .send({ name: "Another shop", domain: "noon.com" })
    .expect(409);

  assert.equal(duplicate.body.success, false);
  assert.equal(duplicate.body.message, "This store name or domain already exists.");

  const invalid = await request(app)
    .post(path)
    .send({ name: "Invalid shop", domain: "not a domain" })
    .expect(400);

  assert.equal(invalid.body.success, false);
  assert.equal(await SupportedStore.countDocuments({ domain: "noon.com" }), 1);
});

test("admin can list active and inactive stores in alphabetical order", async () => {
  const inactive = await SupportedStore.create({
    name: "alpha shop",
    domain: "alpha-shop.example",
    isActive: false,
  });

  const active = await SupportedStore.create({
    name: "Beta shop",
    domain: "beta-shop.example",
    isActive: true,
  });

  const app = express();
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const response = await request(app)
    .get("/api/admin/stores")
    .expect(200);

  assert.equal(response.body.success, true);

  const testStores = response.body.data.filter(
    (store) => store.id === inactive.id || store.id === active.id
  );

  assert.deepEqual(testStores, [
    {
      id: inactive.id,
      name: "alpha shop",
      domain: "alpha-shop.example",
      isActive: false,
    },
    {
      id: active.id,
      name: "Beta shop",
      domain: "beta-shop.example",
      isActive: true,
    },
  ]);
});