import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import guestRoutes from "../src/routes/guestRoutes.js";
import Report from "../src/models/Report.js";
import { User } from "../src/models/User.js";
import Registry from "../src/models/Registry.js";
import Gift from "../src/models/Gift.js";
import OccasionType from "../src/models/OccasionType.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

// A small app with ONLY the guest routes, mounted like server.js will mount them
const app = express();
app.use(express.json());
app.use("/api/public", guestRoutes);

before(startTestDatabase);
beforeEach(clearTestDatabase);
after(stopTestDatabase);

let ownerCount = 0;   // gives every test owner a different email (emails are unique, FR-A1)

// Make an owner, an occasion, a published wishlist and two gifts.
// registryChanges / ownerChanges let each test change one thing (e.g. { visibility: "private" })
async function createWishlist(registryChanges = {}, ownerChanges = {}) {
  const owner = await User.create({
    name: "Elham Moafa",
    email: `elham${++ownerCount}@test.com`,
    passwordHash: "test-hash",   // the real User model requires it; guests never log in, so any text works
    ...ownerChanges,
  });
  // OccasionType names are unique, so reuse "Birthday" if this test already made it
  const occasion =
    (await OccasionType.findOne({ name: "Birthday" })) ||
    (await OccasionType.create({ name: "Birthday" }));
  const registry = await Registry.create({
    ownerId: owner._id,
    name: "Elham's birthday",
    occasionTypeId: occasion._id,
    status: "published",
    visibility: "linkOnly",
    ...registryChanges,
  });

  // SAR 45 mug, 1 of 3 reserved | SAR 600 headphones, group gift with SAR 200 pledged
  await Gift.create({ registryId: registry._id, name: "Coffee mug", priceHalalas: 4500, quantity: 3, reservedUnits: 1 });
  await Gift.create({ registryId: registry._id, name: "Headphones", priceHalalas: 60000, isGroupGift: true, pledgedHalalas: 20000 });

  return registry;
}

// TEST 1: a published Link-only wishlist opens with its gifts and their status (G1, G2, G3)
test("opens a published wishlist with its gifts and their status", async () => {
  const registry = await createWishlist();

  const res = await request(app).get(`/api/public/registries/${registry._id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.registry.name, "Elham's birthday");
  assert.equal(res.body.data.occasionName, "Birthday");
  assert.equal(res.body.data.ownerName, "Elham");
  assert.deepEqual(
    res.body.data.gifts.map((gift) => [gift.name, gift.status, gift.price]).sort(),
    [["Coffee mug", "partlyReserved", 45], ["Headphones", "groupInProgress", 600]]
  );
});

// TEST 2: privacy, the owner's email and id never reach the guest (NFR9)
test("never sends the owner's email or id to guests", async () => {
  const registry = await createWishlist();
  const owner = await User.findById(registry.ownerId);

  const res = await request(app).get(`/api/public/registries/${registry._id}`);
  const body = JSON.stringify(res.body);   // the whole answer as one string

  assert.equal(body.includes(owner.email), false);
  assert.equal(body.includes(registry.ownerId), false);
});

// TEST 3: every "can't open" case gives the SAME 404 answer, with no details (G1)
test("shows 'not available' for private, draft, hidden, suspended-owner and unknown wishlists", async () => {
  const cases = [
    await createWishlist({ visibility: "private" }),
    await createWishlist({ status: "draft" }),
    await createWishlist({ isHidden: true }),
    await createWishlist({}, { status: "suspended" }),
    { _id: "no-such-wishlist" },
  ];

  for (const registry of cases) {
    const res = await request(app).get(`/api/public/registries/${registry._id}`);
    assert.equal(res.status, 404);
    assert.equal(res.body.message, "This wishlist isn't available.");
  }
});

// ---------- Gift details: GET /api/public/gifts/:giftId (W13, G2) ----------

// TEST 4: a gift from an open wishlist opens with its status and its wishlist's info
test("opens a gift from an open wishlist", async () => {
  const registry = await createWishlist();
  const mug = await Gift.findOne({ registryId: registry._id, name: "Coffee mug" });

  const res = await request(app).get(`/api/public/gifts/${mug._id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.gift.name, "Coffee mug");
  assert.equal(res.body.data.gift.status, "partlyReserved");
  assert.equal(res.body.data.gift.availableUnits, 2);   // 3 units, 1 reserved
  assert.equal(res.body.data.registry.name, "Elham's birthday");
  assert.equal(res.body.data.ownerName, "Elham");
});

// TEST 5: having a gift's link is NOT enough if its wishlist is hidden or private (G1)
test("does not open a gift whose wishlist is hidden or private", async () => {
  const hidden = await createWishlist({ isHidden: true });
  const privateList = await createWishlist({ visibility: "private" });

  for (const registry of [hidden, privateList]) {
    const gift = await Gift.findOne({ registryId: registry._id });
    const res = await request(app).get(`/api/public/gifts/${gift._id}`);

    assert.equal(res.status, 404);
    assert.equal(res.body.message, "This wishlist isn't available.");
  }
});

// TEST 6: a gift id that doesn't exist
test("returns 404 for a gift that does not exist", async () => {
  const res = await request(app).get("/api/public/gifts/no-such-gift");

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Gift not found.");
});

// ---------- Reports: POST /api/public/registries/:registryId/reports (W19) ----------

function report(registryId, body) {
  return request(app).post(`/api/public/registries/${registryId}/reports`).send(body);
}

// TEST 7: a public wishlist is reported and saved as "open" for the admin
test("reports a public wishlist and saves it as open", async () => {
  const registry = await createWishlist({ visibility: "public" });

  const res = await report(registry._id, { reason: "spam", details: "  Looks like a fake shop " });

  assert.equal(res.status, 201);
  assert.equal(res.body.message, "Thanks, our team will review this.");

  // check what was really saved
  const saved = await Report.findById(res.body.data.id);
  assert.equal(saved.status, "open");
  assert.equal(saved.type, "registry");
  assert.equal(saved.giftId, null);
  assert.equal(saved.details, "Looks like a fake shop");   // trimmed
});

// TEST 8: one gift of a public wishlist
test("reports one gift of a public wishlist", async () => {
  const registry = await createWishlist({ visibility: "public" });
  const mug = await Gift.findOne({ registryId: registry._id, name: "Coffee mug" });

  const res = await report(registry._id, { reason: "inappropriate", giftId: mug._id });

  assert.equal(res.status, 201);
  const saved = await Report.findById(res.body.data.id);
  assert.equal(saved.type, "gift");
  assert.equal(saved.giftId, mug._id);
});

// TEST 9: Link only wishlists can't be reported (the server checks, not only the hidden button)
test("only public wishlists can be reported", async () => {
  const registry = await createWishlist({ visibility: "linkOnly" });

  const res = await report(registry._id, { reason: "spam" });

  assert.equal(res.status, 403);
  assert.equal(res.body.message, "Only public wishlists can be reported.");
  assert.equal(await Report.countDocuments(), 0);
});

// TEST 10: a gift from ANOTHER (private) wishlist can't be reported through a public one
test("a gift from another wishlist can't be reported here", async () => {
  const registry = await createWishlist({ visibility: "public" });
  const other = await createWishlist({ visibility: "private" });
  const privateGift = await Gift.findOne({ registryId: other._id });

  const res = await report(registry._id, { reason: "other", giftId: privateGift._id });

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Gift not found in this wishlist.");
});

// TEST 11: the reason must be one of the three in W19
test("a report needs one of the allowed reasons", async () => {
  const registry = await createWishlist({ visibility: "public" });

  const res = await report(registry._id, { reason: "boring" });

  assert.equal(res.status, 400);
  assert.ok(res.body.errors.reason);
  assert.equal(await Report.countDocuments(), 0);
});