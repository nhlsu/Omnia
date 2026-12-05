import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import SupportedStore from "../../src/models/SupportedStore.js";
import { addAdminStore, AdminStoreConflictError } from "../../src/admin/addAdminStore.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";
import { updateAdminStore } from "../../src/admin/updateAdminStore.js";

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

test("updates the store name and domain and preserves its active status", async () => {
  const store = await addAdminStore({ name: "Home Shop", domain: "home-shop.example" });

  const updated = await updateAdminStore(store.id, {
    name: "  Home Gifts  ",
    domain: "https://www.HOME-GIFTS.example/",
  });

  assert.deepEqual(updated, {
    id: store.id,
    name: "Home Gifts",
    domain: "home-gifts.example",
    isActive: true,
  });
});

test("disables and reactivates a store without changing its name or domain", async () => {
  const store = await addAdminStore({ name: "Paper Shop", domain: "paper-shop.example" });

  for (const isActive of [false, true]) {
    const updated = await updateAdminStore(store.id, { isActive });
    assert.deepEqual(updated, { ...store, isActive });

    const saved = await SupportedStore.findById(store.id).lean();
    assert.equal(saved.isActive, isActive);
  }
});

test("rejects a duplicate domain and keeps the original store data", async () => {
  await addAdminStore({ name: "Flower Shop", domain: "flowers.example" });
  const store = await addAdminStore({ name: "Book Shop", domain: "books.example" });

  await assert.rejects(
    () => updateAdminStore(store.id, {
      name: "Changed Name",
      domain: "https://www.FLOWERS.example/",
    }),
    AdminStoreConflictError
  );

  const saved = await SupportedStore.findById(store.id).lean();
  assert.equal(saved.name, "Book Shop");
  assert.equal(saved.domain, "books.example");
});

test("returns null when updating a missing store", async () => {
  const result = await updateAdminStore("missing-store", { isActive: false });
  assert.equal(result, null);
});

test("updating a store requires login and leaves the store unchanged", async () => {
  const store = await addAdminStore({
    name: "Garden Shop",
    domain: "garden-shop.example",
  });

  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);

  await request(app)
    .patch(`/api/admin/stores/${store.id}`)
    .send({ isActive: false })
    .expect(401);

  const saved = await SupportedStore.findById(store.id).lean();
  assert.equal(saved.isActive, true);
});

test("admin can update a store and gets 400, 409 or 404 when appropriate", async () => {
  const store = await addAdminStore({
    name: "Art Shop",
    domain: "art-shop.example",
  });

  await addAdminStore({
    name: "Craft Shop",
    domain: "craft-shop.example",
  });

  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const path = `/api/admin/stores/${store.id}`;

  const updated = await request(app)
    .patch(path)
    .send({ isActive: false })
    .expect(200);

  assert.deepEqual(updated.body, {
    success: true,
    data: { ...store, isActive: false },
  });

  await request(app)
    .patch(path)
    .send({ isActive: "false" })
    .expect(400);

  await request(app)
    .patch(path)
    .send({ domain: "craft-shop.example" })
    .expect(409);

  await request(app)
    .patch("/api/admin/stores/missing-store")
    .send({ isActive: true })
    .expect(404);

  const saved = await SupportedStore.findById(store.id).lean();
  assert.equal(saved.isActive, false);
  assert.equal(saved.domain, "art-shop.example");
});