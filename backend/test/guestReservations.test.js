import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import guestRoutes from "../src/routes/guestRoutes.js";
import Reservation from "../src/models/Reservation.js";
import { User, Registry, Gift } from "./helpers/sharedModels.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

const app = express();
app.use(express.json());
app.use("/api/public", guestRoutes);

before(startTestDatabase);
beforeEach(clearTestDatabase);
after(stopTestDatabase);

let ownerCount = 0;

// A published wishlist with ONE gift. giftChanges / registryChanges change what each test needs.
async function createGift(giftChanges = {}, registryChanges = {}) {
  const owner = await User.create({ name: "Elham Moafa", email: `elham${++ownerCount}@test.com` });
  const registry = await Registry.create({
    ownerId: owner._id,
    name: "Elham's birthday",
    status: "published",
    visibility: "linkOnly",
    ...registryChanges,
  });

  return Gift.create({ registryId: registry._id, name: "Coffee mug", priceHalalas: 4500, quantity: 1, ...giftChanges });
}

// Send a reserve request with a valid form. "body" can change any field.
function reserve(giftId, body = {}) {
  return request(app)
    .post(`/api/public/gifts/${giftId}/reservations`)
    .send({ displayName: "Sara", email: "sara@test.com", ...body });
}

// TEST 1: a normal reservation (G4)
test("reserves an available gift and returns a 6-character code", async () => {
  const gift = await createGift({ quantity: 3 });

  const res = await reserve(gift._id, { units: 1 });

  assert.equal(res.status, 201);
  assert.match(res.body.data.reservation.code, /^[A-Z0-9]{6}$/);
  assert.equal(res.body.data.gift.status, "partlyReserved");
  assert.equal(res.body.data.gift.availableUnits, 2);

  // check the DATABASE too, not only the answer
  const saved = await Gift.findById(gift._id);
  assert.equal(saved.reservedUnits, 1);
  assert.equal(await Reservation.countDocuments(), 1);
});

// TEST 2: wrong form -> 400 with a message per field, nothing saved
test("returns 400 with field errors and saves nothing when the form is wrong", async () => {
  const gift = await createGift();

  const res = await reserve(gift._id, { displayName: "  ", email: "not-an-email" });

  assert.equal(res.status, 400);
  assert.ok(res.body.errors.displayName);
  assert.ok(res.body.errors.email);
  assert.equal(await Reservation.countDocuments(), 0);
});

// TEST 3: asking for more than what's left
test("returns 409 when asking for more units than are left", async () => {
  const gift = await createGift({ quantity: 3, reservedUnits: 1 });

  const res = await reserve(gift._id, { units: 5 });

  assert.equal(res.status, 409);
  assert.equal(res.body.message, "Only 2 left to reserve.");
});

// TEST 4: THE most important test. Two guests, last unit, same moment (NFR4)
test("two guests reserving the LAST unit at the same time: only one gets it (NFR4)", async () => {
  const gift = await createGift({ quantity: 1 });

  // start BOTH requests together, then wait for both
  const [first, second] = await Promise.all([
    reserve(gift._id, { displayName: "Sara", email: "sara@test.com" }),
    reserve(gift._id, { displayName: "Noura", email: "noura@test.com" }),
  ]);

  // we don't know who wins, only that one gets 201 and the other 409
  assert.deepEqual([first.status, second.status].sort(), [201, 409]);

  const loser = first.status === 409 ? first : second;
  assert.equal(loser.body.message, "Someone just reserved this gift.");

  // the counter is 1, not 2, and only one reservation exists
  const saved = await Gift.findById(gift._id);
  assert.equal(saved.reservedUnits, 1);
  assert.equal(await Reservation.countDocuments(), 1);
});

// TEST 5: ten guests at once, only 3 units
test("ten guests at once for 3 units: exactly 3 reservations are saved", async () => {
  const gift = await createGift({ quantity: 3 });

  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) => reserve(gift._id, { email: `guest${i}@test.com` }))
  );

  const created = results.filter((res) => res.status === 201).length;
  assert.equal(created, 3);

  const saved = await Gift.findById(gift._id);
  assert.equal(saved.reservedUnits, 3);
  assert.equal(await Reservation.countDocuments(), 3);
});

// TEST 6: a gift is EITHER reserved OR a group gift, never both
test("a group gift with pledges can't be reserved", async () => {
  const gift = await createGift({ isGroupGift: true, pledgedHalalas: 2000 });

  const res = await reserve(gift._id);

  assert.equal(res.status, 409);
  assert.equal(res.body.message, "This gift is a group gift. Join the group gift instead.");
});

// TEST 7: hidden wishlist -> 404, nothing saved
test("a gift in a hidden wishlist can't be reserved", async () => {
  const gift = await createGift({}, { isHidden: true });

  const res = await reserve(gift._id);

  assert.equal(res.status, 404);
  assert.equal(await Reservation.countDocuments(), 0);
});