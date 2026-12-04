import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import registryRoutes from "../src/routes/registryRoutes.js";
import Gift from "../src/models/Gift.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";

// A small app with only the routes under test (no server.listen, no Atlas).
const app = express();
app.use(express.json());
app.use("/api/registries", registryRoutes);

before(startTestDatabase);
beforeEach(clearTestDatabase);
after(stopTestDatabase);

// Creates a registry as the given owner and returns its id.
async function createRegistry(owner) {
  const res = await request(app)
    .post("/api/registries")
    .set("X-Owner-Id", owner)
    .send({ name: "My Birthday" });
  return res.body.data.id;
}

// Adds a gift to the registry as the given owner.
function addGift(owner, registryId, body) {
  return request(app)
    .post(`/api/registries/${registryId}/gifts`)
    .set("X-Owner-Id", owner)
    .send(body);
}

test("adds a gift with defaults and the price in SAR (201)", async () => {
  const registryId = await createRegistry(OWNER_A);

  const res = await addGift(OWNER_A, registryId, { name: "Coffee Maker", price: 199.99 });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.name, "Coffee Maker");
  assert.equal(res.body.data.price, 199.99);
  assert.equal(res.body.data.quantity, 1);
  assert.equal(res.body.data.isGroupGift, false);
  assert.equal(res.body.data.registryId, registryId);
  assert.equal(res.body.data.priceHalalas, undefined);
  assert.ok(res.body.data.id);

  // The stored document keeps the price in halalas (199.99 SAR -> 19999).
  const stored = await Gift.findById(res.body.data.id).lean();
  assert.equal(stored.priceHalalas, 19999);
});

test("rejects a quantity above 20 (400)", async () => {
  const registryId = await createRegistry(OWNER_A);

  const res = await addGift(OWNER_A, registryId, { name: "Mugs", quantity: 21 });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.ok(res.body.errors.quantity);
});

test("rejects a group gift without a price (400)", async () => {
  const registryId = await createRegistry(OWNER_A);

  const res = await addGift(OWNER_A, registryId, { name: "Sofa", isGroupGift: true });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.ok(res.body.errors.price);
});
