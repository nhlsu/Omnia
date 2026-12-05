import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import guestRoutes from "../src/routes/guestRoutes.js";
import Reservation from "../src/models/Reservation.js";
import { User } from "../src/models/User.js";
import Registry from "../src/models/Registry.js";
import Gift from "../src/models/Gift.js";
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
  const owner = await User.create({
  name: "Elham Moafa",
  email: `elham${++ownerCount}@test.com`,
  passwordHash: "test-hash",   // the real User model requires it; guests never log in
  });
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

// ---------- Lookup and cancel by code (W16, G5) ----------

// Send a code to lookup or cancel. action is "lookup" or "cancel" (the last word of the path)
function codeRequest(action, registryId, code) {
  return request(app)
    .post(`/api/public/registries/${registryId}/reservations/${action}`)
    .send({ code });
}

// TEST 8: a code typed in lowercase with spaces still works; the email is not sent back
test("finds a reservation by its code, even typed in lowercase with spaces", async () => {
  const gift = await createGift();
  const { code } = (await reserve(gift._id)).body.data.reservation;   // reserve first, keep the code

  const res = await codeRequest("lookup", gift.registryId, `  ${code.toLowerCase()} `);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.reservation.code, code);
  assert.equal(res.body.data.giftName, "Coffee mug");
  assert.equal(res.body.data.wishlistName, "Elham's birthday");
  assert.equal(JSON.stringify(res.body).includes("sara@test.com"), false);
});

// TEST 9: a wrong code, or a real code used on ANOTHER wishlist, gives the same 404 (G5)
test("does not find a wrong code or a code from another wishlist", async () => {
  const gift = await createGift();
  const otherGift = await createGift();
  const { code } = (await reserve(gift._id)).body.data.reservation;

  const wrongCode = await codeRequest("lookup", gift.registryId, "ZZZZZZ");
  const otherWishlist = await codeRequest("lookup", otherGift.registryId, code);

  for (const res of [wrongCode, otherWishlist]) {
    assert.equal(res.status, 404);
    assert.equal(res.body.message, "We couldn't find a reservation with this code.");
  }
});

// TEST 10: cancel gives the units back; the same code can't cancel again
test("cancelling gives the units back, and the same code can't cancel twice", async () => {
  const gift = await createGift({ quantity: 3 });
  const { code } = (await reserve(gift._id, { units: 2 })).body.data.reservation;

  const first = await codeRequest("cancel", gift.registryId, code);

  assert.equal(first.status, 200);
  const saved = await Gift.findById(gift._id);
  assert.equal(saved.reservedUnits, 0);                 // both units are back
  assert.equal(await Reservation.countDocuments(), 0);

  const second = await codeRequest("cancel", gift.registryId, code);
  assert.equal(second.status, 404);
});

// TEST 11: two cancels at the SAME moment give the units back ONLY ONCE.
// Another guest already holds 1 unit, so the right answer is 1 (a double give-back would make it 0)
test("two cancel requests at the same time give the units back only once", async () => {
  const gift = await createGift({ quantity: 3, reservedUnits: 1 });
  const { code } = (await reserve(gift._id)).body.data.reservation;   // now reservedUnits = 2

  const [first, second] = await Promise.all([
    codeRequest("cancel", gift.registryId, code),
    codeRequest("cancel", gift.registryId, code),
  ]);

  assert.deepEqual([first.status, second.status].sort(), [200, 404]);

  const saved = await Gift.findById(gift._id);
  assert.equal(saved.reservedUnits, 1);
});

// ---------- Reservation email (G4) ----------

// TEST 12: a failed email never cancels the reservation; test mode "sends" it
test("reports whether the reservation email was sent, and a failed email keeps the reservation", async () => {
  const gift = await createGift({ quantity: 2 });

  // no email settings -> sendEmail fails -> emailSent is false, but the reservation is saved
  delete process.env.EMAIL_MODE;
  const withoutEmail = await reserve(gift._id, { email: "sara@test.com" });

  assert.equal(withoutEmail.status, 201);
  assert.equal(withoutEmail.body.data.emailSent, false);

  // Raghad's offline test mode builds the email without sending it -> emailSent is true
  process.env.EMAIL_MODE = "test";

  try {
    const withEmail = await reserve(gift._id, { email: "noura@test.com" });
    assert.equal(withEmail.body.data.emailSent, true);
  } finally {
    delete process.env.EMAIL_MODE;   // put it back so other tests are not affected
  }
});