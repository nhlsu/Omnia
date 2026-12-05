
import {
  before,
  after,
  beforeEach,
  test,
} from "node:test";

import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";

import {
  MongoMemoryServer,
} from "mongodb-memory-server";

import { createApp } from "../../src/app.js";
import { User } from "../../src/models/User.js";

import {
  hashPassword,
  comparePassword,
} from "../../src/utils/password.js";

let mongoServer;
let app;
let existingPasswordHash;

const validInput = {
  name: "Test Owner",
  email: "owner@example.com",
  password: "Password123",
  confirmPassword: "Password123",
};

// ==============================
// Test setup and cleanup
// ==============================

before(async () => {
  process.env.NODE_ENV = "test";

  process.env.SESSION_SECRET =
    crypto.randomBytes(48).toString("hex");

  process.env.CLIENT_ORIGIN =
    "http://localhost:5173";

  process.env.COOKIE_SAME_SITE = "lax";
  process.env.TRUST_PROXY_HOPS = "0";

  // Start an isolated MongoDB instance
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(
    mongoServer.getUri(),
    {
      dbName: "omnia_register_test",
    }
  );

  // Ensure database indexes are created
  await User.init();

  existingPasswordHash =
    await hashPassword("ExistingPassword123");

  app = createApp();
});

beforeEach(async () => {
  await User.deleteMany({});
});

after(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

// Helper for sending registration requests
function registerAccount(changes = {}) {
  return request(app)
    .post("/api/auth/register")
    .set("X-Omnia-CSRF", "1")
    .send({
      ...validInput,
      ...changes,
    });
}

// ==============================
// Registration integration tests
// ==============================

test("Creates an active owner with a hashed password and automatically authenticates", async () => {
  const response = await registerAccount();

  assert.equal(response.status, 201);
  assert.equal(response.body.success, true);

  const responseUser = response.body.data.user;

  assert.equal(responseUser.role, "owner");
  assert.equal(responseUser.status, "active");
  assert.equal(responseUser.email, validInput.email);

  const storedUser = await User.findById(
    responseUser.id
  ).select("+passwordHash").lean();

  assert.ok(storedUser);

  assert.notEqual(
    storedUser.passwordHash,
    validInput.password
  );

  assert.equal(
    await comparePassword(
      validInput.password,
      storedUser.passwordHash
    ),
    true
  );

  assert.equal(storedUser.tokenVersion, 0);
  assert.equal(storedUser.failedAttempts, 0);
  assert.equal(storedUser.lockedUntil, null);

  assert.equal("passwordHash" in responseUser, false);
  assert.equal("password" in responseUser, false);
  assert.equal("confirmPassword" in responseUser, false);
  assert.equal("token" in response.body.data, false);

  const authCookie = response.headers["set-cookie"]
    ?.find((cookie) =>
      cookie.startsWith("omnia_auth=")
    );

  assert.ok(authCookie);
  assert.match(authCookie, /HttpOnly/i);

  const meResponse = await request(app)
    .get("/api/auth/me")
    .set("Cookie", authCookie.split(";")[0]);

  assert.equal(meResponse.status, 200);

  assert.equal(
    meResponse.body.data.user.id,
    responseUser.id
  );

  // Verify that the registered owner can also log in
  const loginResponse = await request(app)
    .post("/api/auth/login")
    .set("X-Omnia-CSRF", "1")
    .send({
      email: validInput.email,
      password: validInput.password,
    });

  assert.equal(loginResponse.status, 200);

  assert.equal(
    loginResponse.body.data.user.id,
    responseUser.id
  );
});

test("Normalizes the registered name and email", async () => {
  const response = await registerAccount({
    name: "  Test Owner  ",
    email: "  OWNER@EXAMPLE.COM  ",
  });

  assert.equal(response.status, 201);

  const user = await User.findOne({
    email: "owner@example.com",
  }).lean();

  assert.ok(user);
  assert.equal(user.name, "Test Owner");
  assert.equal(user.email, "owner@example.com");
});

test("Rejects missing required registration fields", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .set("X-Omnia-CSRF", "1")
    .send({});

  assert.equal(response.status, 400);

  assert.ok(response.body.errors.name);
  assert.ok(response.body.errors.email);
  assert.ok(response.body.errors.password);
  assert.ok(response.body.errors.confirmPassword);

  assert.equal(await User.countDocuments(), 0);
  assert.equal(response.headers["set-cookie"], undefined);
});

test("Rejects mismatched passwords", async () => {
  const response = await registerAccount({
    confirmPassword: "DifferentPassword123",
  });

  assert.equal(response.status, 400);
  assert.ok(response.body.errors.confirmPassword);

  assert.equal(await User.countDocuments(), 0);
});

test("Rejects passwords that do not meet requirements", async () => {
  const response = await registerAccount({
    password: "abcdefgh",
    confirmPassword: "abcdefgh",
  });

  assert.equal(response.status, 400);
  assert.ok(response.body.errors.password);

  assert.equal(await User.countDocuments(), 0);
});

test("Prevents unauthorized role and account field assignment", async () => {
  const response = await registerAccount({
    role: "admin",
    status: "suspended",
    tokenVersion: 999,
    failedAttempts: 20,
    suspensionReason: "Unauthorized value",
  });

  assert.equal(response.status, 201);

  const user = await User.findOne({
    email: validInput.email,
  }).lean();

  assert.equal(user.role, "owner");
  assert.equal(user.status, "active");
  assert.equal(user.tokenVersion, 0);
  assert.equal(user.failedAttempts, 0);
  assert.equal(user.suspensionReason, "");
});

test("Rejects an email belonging to an existing owner", async () => {
  await User.create({
    name: "Existing Owner",
    email: validInput.email,
    passwordHash: existingPasswordHash,
    role: "owner",
  });

  const response = await registerAccount({
    email: "  OWNER@EXAMPLE.COM  ",
  });

  assert.equal(response.status, 409);
  assert.ok(response.body.errors.email);

  assert.equal(await User.countDocuments(), 1);
  assert.equal(response.headers["set-cookie"], undefined);

  const user = await User.findOne({
    email: validInput.email,
  }).select("+passwordHash").lean();

  assert.equal(
    user.passwordHash,
    existingPasswordHash
  );
});

test("Rejects an email belonging to an existing administrator", async () => {
  await User.create({
    name: "Existing Admin",
    email: validInput.email,
    passwordHash: existingPasswordHash,
    role: "admin",
  });

  const response = await registerAccount();

  assert.equal(response.status, 409);
  assert.ok(response.body.errors.email);
  assert.equal(await User.countDocuments(), 1);

  const admin = await User.findOne({
    email: validInput.email,
  }).lean();

  assert.equal(admin.role, "admin");
  assert.equal(response.headers["set-cookie"], undefined);
});

test("Concurrent registrations cannot create duplicate accounts", async () => {
  const responses = await Promise.all([
    registerAccount(),
    registerAccount(),
  ]);

  const statuses = responses
    .map((response) => response.status)
    .sort((a, b) => a - b);

  assert.deepEqual(statuses, [201, 409]);

  assert.equal(
    await User.countDocuments({
      email: validInput.email,
    }),
    1
  );

  const rejectedResponse = responses.find(
    (response) => response.status === 409
  );

  assert.ok(rejectedResponse.body.errors.email);

  assert.equal(
    rejectedResponse.headers["set-cookie"],
    undefined
  );
});

test("Rejects registration without CSRF protection", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send(validInput);

  assert.equal(response.status, 403);
  assert.equal(await User.countDocuments(), 0);
});

test("Rejects registration from an untrusted origin", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .set("X-Omnia-CSRF", "1")
    .set("Origin", "https://untrusted.example.com")
    .send(validInput);

  assert.equal(response.status, 403);
  assert.equal(await User.countDocuments(), 0);
});

test("Enforces registration rate limiting", async () => {
  // Simulate a separate client behind a trusted proxy.
  // This configuration applies only to this test app.
  const rateLimitApp = createApp();
  rateLimitApp.set("trust proxy", 1);

  function sendRequest() {
    return request(rateLimitApp)
      .post("/api/auth/register")
      .set("X-Forwarded-For", "192.0.2.10")
      .set("X-Omnia-CSRF", "1")
      .send({});
  }

  for (let i = 0; i < 10; i++) {
    const response = await sendRequest();

    assert.equal(response.status, 400);
  }

  const response = await sendRequest();

  assert.equal(response.status, 429);
  assert.ok(response.headers["retry-after"]);

  assert.equal(
    response.headers["cache-control"],
    "no-store"
  );

  assert.equal(await User.countDocuments(), 0);
});
