import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import registryRoutes from "../src/routes/registryRoutes.js";
import fakeOwner from "./helpers/fakeOwner.js";
import OccasionType from "../src/models/OccasionType.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";
const OCCASION = "33333333-3333-4333-8333-333333333333";

// A small app with only the routes under test (no server.listen, no Atlas).
const app = express();
app.use(express.json());
app.use("/api/registries", fakeOwner, registryRoutes);

before(startTestDatabase);
beforeEach(clearTestDatabase);
after(stopTestDatabase);

// Creates a registry as the given owner.
function createRegistry(owner, body) {
  return request(app).post("/api/registries").set("X-Owner-Id", owner).send(body);
}

test("rejects a request with no logged-in owner (401)", async () => {
  // fakeOwner falls back to FAKE_OWNER_ID, so clear it for this test and put it back after
  const savedFakeOwner = process.env.FAKE_OWNER_ID;
  delete process.env.FAKE_OWNER_ID;

  try {
    const res = await request(app).get("/api/registries");

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  } finally {
    if (savedFakeOwner !== undefined) process.env.FAKE_OWNER_ID = savedFakeOwner;
  }
});

test("creates a draft with linkOnly by default (201)", async () => {
  const res = await createRegistry(OWNER_A, { name: "My Birthday" });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.status, "draft");
  assert.equal(res.body.data.visibility, "linkOnly");
  assert.equal(res.body.data.ownerId, OWNER_A);
  assert.ok(res.body.data.id);
});

test("ignores ownerId and isHidden sent in the body", async () => {
  const res = await createRegistry(OWNER_A, {
    name: "My Birthday",
    ownerId: OWNER_B,
    isHidden: true,
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.data.ownerId, OWNER_A);
  assert.equal(res.body.data.isHidden, false);
});

test("rejects a name that is too short (400)", async () => {
  const res = await createRegistry(OWNER_A, { name: "Hi" });

  assert.equal(res.status, 400);
  assert.ok(res.body.errors.name);
});

test("rejects a past date (400)", async () => {
  const res = await createRegistry(OWNER_A, { name: "My Birthday", date: "2020-01-01" });

  assert.equal(res.status, 400);
  assert.ok(res.body.errors.date);
});

test("refuses to publish without an occasion (400)", async () => {
  const created = await createRegistry(OWNER_A, { name: "My Birthday" });
  const id = created.body.data.id;

  const res = await request(app)
    .patch(`/api/registries/${id}`)
    .set("X-Owner-Id", OWNER_A)
    .send({ status: "published" });

  assert.equal(res.status, 400);
  assert.ok(res.body.errors.occasionTypeId);
});

test("publishes once an occasion is set (200)", async () => {
  await OccasionType.create({ _id: OCCASION, name: "Birthday" });
  const created = await createRegistry(OWNER_A, { name: "My Birthday" });
  const id = created.body.data.id;

  const res = await request(app)
    .patch(`/api/registries/${id}`)
    .set("X-Owner-Id", OWNER_A)
    .send({ status: "published", occasionTypeId: OCCASION });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.status, "published");
});

test("lists only the owner's own registries", async () => {
  await createRegistry(OWNER_A, { name: "My Birthday" });
  await createRegistry(OWNER_A, { name: "My Wedding" });
  await createRegistry(OWNER_B, { name: "Other Party" });

  const res = await request(app).get("/api/registries").set("X-Owner-Id", OWNER_A);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 2);
  assert.ok(res.body.data.every((registry) => registry.ownerId === OWNER_A));
});

test("hides another owner's registry (404)", async () => {
  const created = await createRegistry(OWNER_B, { name: "Other Party" });
  const id = created.body.data.id;

  const getRes = await request(app).get(`/api/registries/${id}`).set("X-Owner-Id", OWNER_A);
  assert.equal(getRes.status, 404);

  const patchRes = await request(app)
    .patch(`/api/registries/${id}`)
    .set("X-Owner-Id", OWNER_A)
    .send({ name: "Taken Over" });
  assert.equal(patchRes.status, 404);

  // the 404 must also mean nothing changed: B still sees the original name
  const ownerRes = await request(app).get(`/api/registries/${id}`).set("X-Owner-Id", OWNER_B);
  assert.equal(ownerRes.status, 200);
  assert.equal(ownerRes.body.data.registry.name, "Other Party");
});

test("does not share a draft (409)", async () => {
  const created = await createRegistry(OWNER_A, { name: "My Birthday" });
  const id = created.body.data.id;

  const res = await request(app).get(`/api/registries/${id}/share`).set("X-Owner-Id", OWNER_A);

  assert.equal(res.status, 409);
});

test("refuses an occasion the admin turned off (400)", async () => {
  await OccasionType.create({ _id: OCCASION, name: "Birthday", isActive: false });

  const res = await createRegistry(OWNER_A, { name: "My Birthday", occasionTypeId: OCCASION });

  assert.equal(res.status, 400);
  assert.ok(res.body.errors.occasionTypeId);
});