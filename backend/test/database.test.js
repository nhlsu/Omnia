import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import Reservation from "../src/models/Reservation.js";
import { Gift } from "./helpers/sharedModels.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

// STEP 1: start before all tests, empty before EACH test, stop at the end
before(startTestDatabase);
beforeEach(clearTestDatabase);
after(stopTestDatabase);

// STEP 2: we can save a gift and a reservation
test("saves a gift and a reservation in the test database", async () => {
  const gift = await Gift.create({ registryId: "r1", name: "Coffee mug", quantity: 2 });

  await Reservation.create({
    giftId: gift._id,
    registryId: "r1",
    displayName: "Sara",
    email: "sara@test.com",
    units: 1,
    code: "K7Q2MZ",
  });

  assert.equal(await Reservation.countDocuments(), 1);   // exactly one reservation saved
  assert.equal(gift.reservedUnits, 0);                // the counter starts at its default
});

// STEP 3: the "unique" index really blocks a duplicate code (MongoDB error 11000)
test("rejects two reservations with the same code", async () => {
  const reservation = { giftId: "g1", registryId: "r1", displayName: "Sara", email: "sara@test.com", units: 1, code: "K7Q2MZ" };

  await Reservation.create(reservation);
  await assert.rejects(Reservation.create(reservation), { code: 11000 });
});