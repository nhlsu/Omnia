import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import SupportedStore from "../../src/models/SupportedStore.js";
import { addAdminStore, AdminStoreConflictError } from "../../src/addAdminStore.js";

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