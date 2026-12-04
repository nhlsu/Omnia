
import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";

import { createApp } from "../../src/app.js";
import { User } from "../../src/models/User.js";
import { hashPassword } from "../../src/utils/password.js";

// Test configuration
const OWNER_EMAIL = "owner@example.com";
const ADMIN_EMAIL = "admin@example.com";
const PASSWORD = "TestPassword123";

let mongoServer;
let app;
let passwordHash;

// Start the isolated test environment
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET = crypto
    .randomBytes(48)
    .toString("hex");

  process.env.COOKIE_SAME_SITE = "lax";
  process.env.TRUST_PROXY_HOPS = "0";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
    dbName: "omnia_auth_test",
  });

  await User.init();

  passwordHash = await hashPassword(PASSWORD);

  app = createApp();
});

// Reset test accounts before each test
beforeEach(async () => {
  await User.deleteMany({});

  await User.create([
    {
      name: "Test Owner",
      email: OWNER_EMAIL,
      passwordHash,
      role: "owner",
      status: "active",
    },
    {
      name: "Test Admin",
      email: ADMIN_EMAIL,
      passwordHash,
      role: "admin",
      status: "active",
    },
  ]);
});

// Clean up the isolated test environment
after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongoServer) {
      await mongoServer.stop();
    }
  }
});

// Helper: send a login request
function login(email, password = PASSWORD) {
  return request(app)
    .post("/api/auth/login")
    .set("X-Omnia-CSRF", "1")
    .send({ email, password });
}

// Helper: extract the authentication cookie
function getAuthCookie(response) {
  const cookie = response.headers["set-cookie"]?.find(
    value => value.startsWith("omnia_auth=")
  );

  assert.ok(cookie, "Authentication cookie is missing");

  return cookie.split(";")[0];
}

// Test 1: Successful owner login
test("Owner can log in", async () => {
  const res = await login(OWNER_EMAIL);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.user.role, "owner");

  const cookie = res.headers["set-cookie"].find(
    value => value.startsWith("omnia_auth=")
  );

  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);

  assert.equal(
    res.body.data.user.passwordHash,
    undefined
  );

  assert.equal(
    res.body.data.user.tokenVersion,
    undefined
  );
});

// Test 2: Successful admin login
test("Admin can log in", async () => {
  const res = await login(ADMIN_EMAIL);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.role, "admin");
});

// Test 3: Incorrect password
test("Incorrect password is rejected", async () => {
  const res = await login(
    OWNER_EMAIL,
    "WrongPassword123"
  );

  assert.equal(res.status, 401);

  const user = await User.findOne({
    email: OWNER_EMAIL,
  });

  assert.equal(user.failedAttempts, 1);
});

// Test 4: Nonexistent email
test("Nonexistent email is rejected", async () => {
  const res = await login("unknown@example.com");

  assert.equal(res.status, 401);
  assert.equal(
    res.body.message,
    "Email or password is incorrect."
  );
});

// Test 5: Retrieve authenticated user
test("Authenticated user can access /me", async () => {
  const loginRes = await login(OWNER_EMAIL);
  const cookie = getAuthCookie(loginRes);

  const res = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookie);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.email, OWNER_EMAIL);

  assert.equal(
    res.body.data.user.passwordHash,
    undefined
  );
});

// Test 6: Reject unauthenticated access
test("Unauthenticated user cannot access /me", async () => {
  const res = await request(app)
    .get("/api/auth/me");

  assert.equal(res.status, 401);
});

// Test 7: Lock account after five failures
test("Account locks after five failed attempts", async () => {
  for (let i = 1; i <= 5; i++) {
    const res = await login(
      OWNER_EMAIL,
      "WrongPassword123"
    );

    assert.equal(
      res.status,
      i === 5 ? 423 : 401
    );
  }

  const user = await User.findOne({
    email: OWNER_EMAIL,
  });

  assert.ok(user.lockedUntil > new Date());

  const res = await login(OWNER_EMAIL);

  assert.equal(res.status, 423);
});

// Test 8: Login after lockout expires
test("Expired lockout allows login", async () => {
  await User.updateOne(
    { email: OWNER_EMAIL },
    {
      $set: {
        failedAttempts: 5,
        lockedUntil: new Date(Date.now() - 1000),
      },
    }
  );

  const res = await login(OWNER_EMAIL);

  assert.equal(res.status, 200);

  const user = await User.findOne({
    email: OWNER_EMAIL,
  });

  assert.equal(user.failedAttempts, 0);
  assert.equal(user.lockedUntil, null);
});

// Test 9: Suspended account cannot log in
test("Suspended account login is rejected", async () => {
  await User.updateOne(
    { email: OWNER_EMAIL },
    { $set: { status: "suspended" } }
  );

  const res = await login(OWNER_EMAIL);

  assert.equal(res.status, 403);
});

// Test 10: Existing token of suspended account
test("Suspended account cannot use an existing token", async () => {
  const loginRes = await login(OWNER_EMAIL);
  const cookie = getAuthCookie(loginRes);

  await User.updateOne(
    { email: OWNER_EMAIL },
    { $set: { status: "suspended" } }
  );

  const res = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookie);

  assert.equal(res.status, 403);
});

// Test 11: Successful logout
test("Logout clears cookie and increments token version", async () => {
  const loginRes = await login(OWNER_EMAIL);
  const cookie = getAuthCookie(loginRes);

  const beforeLogout = await User.findOne({
    email: OWNER_EMAIL,
  });

  const res = await request(app)
    .post("/api/auth/logout")
    .set("X-Omnia-CSRF", "1")
    .set("Cookie", cookie);

  assert.equal(res.status, 200);

  const clearedCookie = res.headers["set-cookie"].find(
    value => value.startsWith("omnia_auth=")
  );

  assert.match(clearedCookie, /^omnia_auth=;/i);
  assert.match(clearedCookie, /Expires=/i);

  const afterLogout = await User.findOne({
    email: OWNER_EMAIL,
  });

  assert.equal(
    afterLogout.tokenVersion,
    beforeLogout.tokenVersion + 1
  );
});

// Test 12: Old JWT cannot be reused
test("Logged-out JWT cannot access protected routes", async () => {
  const loginRes = await login(OWNER_EMAIL);
  const cookie = getAuthCookie(loginRes);

  const logoutRes = await request(app)
    .post("/api/auth/logout")
    .set("X-Omnia-CSRF", "1")
    .set("Cookie", cookie);

  assert.equal(logoutRes.status, 200);

  const res = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookie);

  assert.equal(res.status, 401);
});
