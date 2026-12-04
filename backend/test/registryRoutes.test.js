import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import registryRoutes from "../src/routes/registryRoutes.js";
import { startTestDatabase, clearTestDatabase, stopTestDatabase } from "./helpers/testDatabase.js";

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";
const OCCASION = "33333333-3333-4333-8333-333333333333";

// A small app with only the routes under test (no server.listen, no Atlas).
const app = express();
app.use(express.json());
app.use("/api/registries", registryRoutes);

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
  // TODO: check 400 and errors.name
});

test("rejects a past date (400)", async () => {
  // TODO
});

test("refuses to publish without an occasion (400)", async () => {
  // TODO: create a draft, then PATCH { status: "published" } → 400 and errors.occasionTypeId
});

test("publishes once an occasion is set (200)", async () => {
  // TODO: PATCH { status: "published", occasionTypeId: OCCASION } → 200 and data.status
});

test("lists only the owner's own registries", async () => {
  // TODO: owner A creates 2, owner B creates 1 → GET as A returns 2
});

test("hides another owner's registry (404)", async () => {
  // TODO: B creates one; A tries GET and PATCH on it → 404 both times
});

test("does not share a draft (409)", async () => {
  // TODO: GET /:id/share on a draft → 409
});