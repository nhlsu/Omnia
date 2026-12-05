import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import registryRoutes from "../src/routes/registryRoutes.js";
import fakeOwner from "./helpers/fakeOwner.js";
import Gift from "../src/models/Gift.js";
import Reservation from "../src/models/Reservation.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";

// A small app with only the routes under test (no server.listen, no Atlas).
const app = express();
app.use(express.json());
app.use("/api/registries", fakeOwner, registryRoutes);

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

// Edits a gift in the registry as the given owner.
function updateGift(owner, registryId, giftId, body) {
  return request(app)
    .patch(`/api/registries/${registryId}/gifts/${giftId}`)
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

test("blocks lowering quantity below what's reserved (409)", async () => {
  const registryId = await createRegistry(OWNER_A);
  const added = await addGift(OWNER_A, registryId, { name: "Plates", quantity: 3 });
  const giftId = added.body.data.id;

  // Fake a guest reserving 2 units.
  await Gift.updateOne({ _id: giftId }, { $set: { reservedUnits: 2 } });

  const res = await updateGift(OWNER_A, registryId, giftId, { quantity: 1 });

  assert.equal(res.status, 409);
  assert.equal(res.body.success, false);
  assert.ok(res.body.errors.quantity);

  // The rejected edit left the stored quantity unchanged.
  const stored = await Gift.findById(giftId).lean();
  assert.equal(stored.quantity, 3);
});

test("blocks turning off a group gift with pledges (409)", async () => {
  const registryId = await createRegistry(OWNER_A);
  const added = await addGift(OWNER_A, registryId, { name: "Sofa", isGroupGift: true, price: 300 });
  const giftId = added.body.data.id;

  // Fake guests pledging 50 SAR.
  await Gift.updateOne({ _id: giftId }, { $set: { pledgedHalalas: 5000 } });

  const res = await updateGift(OWNER_A, registryId, giftId, { isGroupGift: false });

  assert.equal(res.status, 409);
  assert.equal(res.body.success, false);
  assert.ok(res.body.errors.isGroupGift);
});

test("edits a gift's name and quantity (200)", async () => {
  const registryId = await createRegistry(OWNER_A);
  const added = await addGift(OWNER_A, registryId, { name: "Old Name" });
  const giftId = added.body.data.id;

  const res = await updateGift(OWNER_A, registryId, giftId, { name: "New Name", quantity: 2 });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.name, "New Name");
  assert.equal(res.body.data.quantity, 2);
});

test("deletes a gift (200)", async () => {
  const registryId = await createRegistry(OWNER_A);
  const added = await addGift(OWNER_A, registryId, { name: "Lamp" });
  const giftId = added.body.data.id;

  // A guest has reserved the gift before the owner deletes it.
  await Reservation.create({
    giftId,
    registryId,
    displayName: "Sara",
    email: "sara@example.com",
    units: 1,
    code: "ABC123",
  });

  const res = await request(app)
    .delete(`/api/registries/${registryId}/gifts/${giftId}`)
    .set("X-Owner-Id", OWNER_A);

  assert.equal(res.status, 200);

  // The registry no longer lists the gift.
  const registry = await request(app)
    .get(`/api/registries/${registryId}`)
    .set("X-Owner-Id", OWNER_A);
  assert.equal(registry.body.data.gifts.length, 0);

  // Deleting the gift also removed its reservation.
  assert.equal(await Reservation.countDocuments({ giftId }), 0);
});

test("hides another owner's gift from edits and deletes (404)", async () => {
  const registryId = await createRegistry(OWNER_B);
  const added = await addGift(OWNER_B, registryId, { name: "Watch" });
  const giftId = added.body.data.id;

  const edit = await updateGift(OWNER_A, registryId, giftId, { name: "Hijacked" });
  assert.equal(edit.status, 404);

  const del = await request(app)
    .delete(`/api/registries/${registryId}/gifts/${giftId}`)
    .set("X-Owner-Id", OWNER_A);
  assert.equal(del.status, 404);

  // The gift is still there, unchanged.
  const stored = await Gift.findById(giftId).lean();
  assert.ok(stored);
  assert.equal(stored.name, "Watch");
});
test("shows the owner who reserved, hides anonymous names and never sends emails", async () => {
  const registryId = await createRegistry(OWNER_A);
  const added = await addGift(OWNER_A, registryId, { name: "Lamp", quantity: 3 });
  const giftId = added.body.data.id;

  await Reservation.create({
    giftId,
    registryId,
    displayName: "Sara",
    email: "sara@example.com",
    units: 1,
    code: "AAA111",
  });
  await Reservation.create({
    giftId,
    registryId,
    displayName: "Hidden Guest",
    email: "hidden@example.com",
    units: 1,
    isAnonymous: true,
    code: "BBB222",
  });

  const res = await request(app)
    .get(`/api/registries/${registryId}`)
    .set("X-Owner-Id", OWNER_A);

  const gift = res.body.data.gifts[0];
  assert.equal(res.status, 200);
  const names = gift.reservedBy.map((entry) => entry.name).sort();
  assert.deepEqual(names, ["A guest (anonymous)", "Sara"]);

  const body = JSON.stringify(res.body);
  assert.ok(!body.includes("Hidden Guest"));
  assert.ok(!body.includes("sara@example.com"));
  assert.ok(!body.includes("hidden@example.com"));
});
