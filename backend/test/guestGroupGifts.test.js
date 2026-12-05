import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import guestRoutes from "../src/routes/guestRoutes.js";
import Contribution from "../src/models/Contribution.js";
import Note from "../src/models/Note.js";
import { hashToken } from "../src/utils/guestHelpers.js";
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

// A published wishlist with ONE group gift that costs SAR 200 (20000 halalas)
async function createGroupGift(giftChanges = {}, registryChanges = {}) {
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

  return Gift.create({
    registryId: registry._id,
    name: "Headphones",
    priceHalalas: 20000,
    isGroupGift: true,
    ...giftChanges,
  });
}

// Send a valid pledge (Noura, SAR 75.50). "body" can change any field
function pledge(giftId, body = {}) {
  return request(app)
    .post(`/api/public/gifts/${giftId}/contributions`)
    .send({ displayName: "Noura", amount: 75.5, ...body });
}

// TEST 1: a pledge is saved, and only the HASH of the secret token is stored
test("saves a pledge and returns a secret token whose hash is stored", async () => {
  const gift = await createGroupGift();

  const res = await pledge(gift._id);

  assert.equal(res.status, 201);
  assert.match(res.body.data.contributorToken, /^[a-f0-9]{64}$/);   // 64 hex characters
  assert.equal(res.body.data.contribution.amount, 75.5);
  assert.equal(res.body.data.gift.status, "groupInProgress");
  assert.equal(res.body.data.gift.remaining, 124.5);

  const saved = await Gift.findById(gift._id);
  assert.equal(saved.pledgedHalalas, 7550);

  // tokenHash is hidden (select: false), "+tokenHash" asks for it this one time
  const contribution = await Contribution.findOne().select("+tokenHash");
  assert.equal(contribution.tokenHash, hashToken(res.body.data.contributorToken));
  assert.notEqual(contribution.tokenHash, res.body.data.contributorToken);   // the token itself is NOT stored
});

// TEST 2: SAR 50 minimum, and never more than what is left
test("rejects amounts below SAR 50 or above what is left", async () => {
  const gift = await createGroupGift();

  const tooSmall = await pledge(gift._id, { amount: 20 });
  const tooBig = await pledge(gift._id, { amount: 250 });

  assert.equal(tooSmall.status, 409);
  assert.equal(tooSmall.body.message, "Minimum contribution is SAR 50.");
  assert.equal(tooBig.status, 409);
  assert.equal(tooBig.body.message, "Maximum is SAR 200.");
  assert.equal(await Contribution.countDocuments(), 0);
});

// TEST 3: only SAR 30 left -> SAR 30 is allowed, then the gift is fully funded and closed
test("allows less than SAR 50 when that is all that's left, then closes pledges", async () => {
  const gift = await createGroupGift({ pledgedHalalas: 17000 });   // SAR 170 of 200 already pledged

  const last = await pledge(gift._id, { amount: 30 });
  const afterFull = await pledge(gift._id, { amount: 50 });

  assert.equal(last.status, 201);
  assert.equal(last.body.data.gift.status, "fullyFunded");
  assert.equal(afterFull.status, 409);
  assert.equal(afterFull.body.message, "This gift is fully funded. Pledges are closed.");
});

// TEST 4: a gift is EITHER reserved OR a group gift; and the owner must turn group gifting on
test("a reserved gift or a gift without group gifting can't take pledges", async () => {
  const reserved = await createGroupGift({ reservedUnits: 1 });
  const normal = await createGroupGift({ isGroupGift: false });

  const resReserved = await pledge(reserved._id);
  const resNormal = await pledge(normal._id);

  assert.equal(resReserved.status, 409);
  assert.equal(resReserved.body.message, "This gift is already reserved.");
  assert.equal(resNormal.status, 409);
  assert.equal(resNormal.body.message, "This gift isn't open for group gifting.");
});

// TEST 5: SAR 100 left, two guests pledge SAR 100 at the SAME moment (NFR4)
test("two guests pledging the rest at the same time: the total never goes over the price (NFR4)", async () => {
  const gift = await createGroupGift({ pledgedHalalas: 10000 });

  const [first, second] = await Promise.all([
    pledge(gift._id, { displayName: "Sara", amount: 100 }),
    pledge(gift._id, { displayName: "Noura", amount: 100 }),
  ]);

  assert.deepEqual([first.status, second.status].sort(), [201, 409]);

  // exactly the price (SAR 200), never SAR 300
  const saved = await Gift.findById(gift._id);
  assert.equal(saved.pledgedHalalas, 20000);
  assert.equal(await Contribution.countDocuments(), 1);
});

// TEST 6: the contributors list, safe fields only. Guests see names even when anonymous (G8)
test("lists contributors with safe fields only, names shown to guests even if anonymous", async () => {
  const gift = await createGroupGift();
  await pledge(gift._id, { displayName: "Sara", amount: 50 });
  const second = await pledge(gift._id, { displayName: "Noura", amount: 60, isAnonymous: true });

  const res = await request(app).get(`/api/public/gifts/${gift._id}/contributions`);

  assert.equal(res.status, 200);

  // sort by name: two pledges saved in the same millisecond have no fixed order
  const byName = [...res.body.data].sort((a, b) => a.displayName.localeCompare(b.displayName));
  assert.deepEqual(byName, [
    { displayName: "Noura", amount: 60, isAnonymous: true },
    { displayName: "Sara", amount: 50, isAnonymous: false },
  ]);

  // no token and no hash anywhere in the answer
  const body = JSON.stringify(res.body);
  assert.equal(body.includes("tokenHash"), false);
  assert.equal(body.includes(second.body.data.contributorToken), false);
});

// TEST 7: hidden wishlist -> 404 for the list and for pledging, nothing saved
test("a group gift in a hidden wishlist can't be opened or pledged to", async () => {
  const gift = await createGroupGift({}, { isHidden: true });

  const list = await request(app).get(`/api/public/gifts/${gift._id}/contributions`);
  const res = await pledge(gift._id);

  assert.equal(list.status, 404);
  assert.equal(res.status, 404);
  assert.equal(await Contribution.countDocuments(), 0);
});

// ---------- Group gift notes (W18, G7) ----------

// The secret token goes in the header, like contributorHeaders in guestApi.js
function readNotes(giftId, token) {
  return request(app)
    .get(`/api/public/gifts/${giftId}/notes`)
    .set("X-Contributor-Token", token);
}

function postNote(giftId, token, body) {
  return request(app)
    .post(`/api/public/gifts/${giftId}/notes`)
    .set("X-Contributor-Token", token)
    .send(body);
}

// TEST 8: a contributor posts a note and reads the thread
test("a contributor can post a note and read the thread", async () => {
  const gift = await createGroupGift();
  const { contributorToken } = (await pledge(gift._id)).body.data;   // pledge first, keep the token

  const posted = await postNote(gift._id, contributorToken, { text: "  I can buy it Thursday " });

  assert.equal(posted.status, 201);
  assert.equal(posted.body.data.text, "I can buy it Thursday");   // trimmed
  assert.equal(posted.body.data.authorName, "Noura");

  const thread = await readNotes(gift._id, contributorToken);

  assert.equal(thread.status, 200);
  assert.deepEqual(thread.body.data.map((note) => note.text), ["I can buy it Thursday"]);
});

// TEST 9: no token, a fake token with the right length, or a REAL token from another gift -> 403
test("no token, a fake token, or another gift's token can't read or post notes (403)", async () => {
  const gift = await createGroupGift();
  const otherGift = await createGroupGift();
  const { contributorToken: otherToken } = (await pledge(otherGift._id)).body.data;

  const tries = [
    await readNotes(gift._id, ""),                  // no token
    await readNotes(gift._id, "a".repeat(64)),   // fake token, right length
    await readNotes(gift._id, otherToken),           // real token, wrong gift
    await postNote(gift._id, otherToken, { text: "Hi" }),
  ];

  for (const res of tries) {
    assert.equal(res.status, 403);
  }
  assert.equal(await Note.countDocuments(), 0);
});

// TEST 10: the author name comes from the PLEDGE. A name sent in the body is ignored
test("the author name comes from the pledge, not from the request", async () => {
  const gift = await createGroupGift();
  const { contributorToken } = (await pledge(gift._id)).body.data;

  const res = await postNote(gift._id, contributorToken, { text: "Hello", authorName: "Elham" });

  assert.equal(res.status, 201);
  assert.equal(res.body.data.authorName, "Noura");
});

// TEST 11: empty note, or more than 300 characters -> 400, nothing saved
test("an empty note or a note over 300 characters is rejected", async () => {
  const gift = await createGroupGift();
  const { contributorToken } = (await pledge(gift._id)).body.data;

  const empty = await postNote(gift._id, contributorToken, { text: "   " });
  const tooLong = await postNote(gift._id, contributorToken, { text: "x".repeat(301) });

  for (const res of [empty, tooLong]) {
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.text);
  }
  assert.equal(await Note.countDocuments(), 0);
});