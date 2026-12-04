
import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";

import { seedAdminAccount } from "../../scripts/seedAccounts.js";
import { User } from "../../src/models/User.js";
import {
  hashPassword,
  comparePassword,
} from "../../src/utils/password.js";
import { createApp } from "../../src/app.js";

// Test credentials
const ADMIN_INPUT = {
  name: "Test Administrator",
  email: "admin@example.com",
  password: "AdminPassword123",
};

let mongoServer;
let app;

// Start isolated test environment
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
    dbName: "omnia_seed_test",
  });

  await User.init();

  app = createApp();
});

// Reset database before each test
beforeEach(async () => {
  await User.deleteMany({});
});

// Clean up test environment
after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongoServer) {
      await mongoServer.stop();
    }
  }
});

// Test 1: Create an administrator
test("Creates an active administrator", async () => {
  const result = await seedAdminAccount(ADMIN_INPUT);

  assert.equal(result.created, true);

  const admin = await User.findById(result.id);

  assert.ok(admin);
  assert.equal(admin.role, "admin");
  assert.equal(admin.status, "active");
});

// Test 2: Normalize credentials
test("Normalizes administrator name and email", async () => {
  const result = await seedAdminAccount({
    ...ADMIN_INPUT,
    name: "  Test Administrator  ",
    email: "  ADMIN@EXAMPLE.COM  ",
  });

  const admin = await User.findById(result.id);

  assert.equal(admin.name, "Test Administrator");
  assert.equal(admin.email, "admin@example.com");
});

// Test 3: Secure password storage
test("Stores a bcrypt-hashed password", async () => {
  const result = await seedAdminAccount(ADMIN_INPUT);

  const admin = await User.findById(result.id)
    .select("+passwordHash");

  assert.notEqual(
    admin.passwordHash,
    ADMIN_INPUT.password
  );

  assert.equal(
    await comparePassword(
      ADMIN_INPUT.password,
      admin.passwordHash
    ),
    true
  );
});

// Test 4: Prevent duplicate accounts
test("Repeated seeding does not create duplicates", async () => {
  const first = await seedAdminAccount(ADMIN_INPUT);
  const second = await seedAdminAccount(ADMIN_INPUT);

  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(first.id, second.id);

  const count = await User.countDocuments({
    email: ADMIN_INPUT.email,
  });

  assert.equal(count, 1);
});

// Test 5: Preserve administrator password
test("Existing administrator password remains unchanged", async () => {
  const result = await seedAdminAccount(ADMIN_INPUT);

  const originalAdmin = await User.findById(result.id)
    .select("+passwordHash");

  await seedAdminAccount({
    ...ADMIN_INPUT,
    password: "DifferentPassword123",
  });

  const updatedAdmin = await User.findById(result.id)
    .select("+passwordHash");

  assert.equal(
    updatedAdmin.passwordHash,
    originalAdmin.passwordHash
  );
});

// Test 6: Prevent privilege escalation
test("Existing owner cannot be promoted through seeding", async () => {
  const owner = await User.create({
    name: "Existing Owner",
    email: ADMIN_INPUT.email,
    passwordHash: await hashPassword(
      ADMIN_INPUT.password
    ),
    role: "owner",
    status: "active",
  });

  await assert.rejects(
    () => seedAdminAccount(ADMIN_INPUT),
    /Email already belongs to a non-admin account/
  );

  const unchangedOwner = await User.findById(owner._id);

  assert.equal(unchangedOwner.role, "owner");

  assert.equal(
    await User.countDocuments({ role: "admin" }),
    0
  );
});

// Test 7: Reject suspended administrator
test("Suspended administrator cannot be reactivated through seeding", async () => {
  const result = await seedAdminAccount(ADMIN_INPUT);

  await User.updateOne(
    { _id: result.id },
    {
      $set: {
        status: "suspended",
      },
    }
  );

  await assert.rejects(
    () => seedAdminAccount(ADMIN_INPUT),
    /Existing administrator account is not active/
  );

  const admin = await User.findById(result.id);

  assert.equal(admin.status, "suspended");
});

// Test 8: Reject invalid credentials
test("Invalid administrator credentials are rejected", async () => {
  const invalidInputs = [
    {
      ...ADMIN_INPUT,
      name: "",
    },
    {
      ...ADMIN_INPUT,
      email: "invalid-email",
    },
    {
      ...ADMIN_INPUT,
      password: undefined,
    },
    {
      ...ADMIN_INPUT,
      password: "abc123",
    },
    {
      ...ADMIN_INPUT,
      password: "OnlyLettersPassword",
    },
    {
      ...ADMIN_INPUT,
      password: "1234567890123456",
    },
    {
      ...ADMIN_INPUT,
      password: "a".repeat(72) + "1",
    },
  ];

  for (const input of invalidInputs) {
    await assert.rejects(
      () => seedAdminAccount(input)
    );
  }

  assert.equal(
    await User.countDocuments({}),
    0
  );
});

// Test 9: Authenticate seeded administrator
test("Seeded administrator can log in through the API", async () => {
  const result = await seedAdminAccount(ADMIN_INPUT);

  const res = await request(app)
    .post("/api/auth/login")
    .set("X-Omnia-CSRF", "1")
    .send({
      email: ADMIN_INPUT.email,
      password: ADMIN_INPUT.password,
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.user.role, "admin");
  assert.equal(res.body.data.user.id, result.id);

  const cookie = res.headers["set-cookie"]?.find(
    value => value.startsWith("omnia_auth=")
  );

  assert.ok(cookie);

  const me = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookie.split(";")[0]);

  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.role, "admin");
  assert.equal(me.body.data.user.id, result.id);
});

// Test 10: Concurrent duplicate prevention
test("Concurrent seeding cannot create duplicate administrators", async () => {
  const results = await Promise.allSettled([
    seedAdminAccount(ADMIN_INPUT),
    seedAdminAccount(ADMIN_INPUT),
    seedAdminAccount(ADMIN_INPUT),
  ]);

  const created = results.filter(
    result =>
      result.status === "fulfilled" &&
      result.value.created === true
  );

  assert.equal(created.length, 1);

  for (const result of results) {
    if (result.status === "rejected") {
      assert.equal(result.reason.code, 11000);
    }
  }

  const count = await User.countDocuments({
    email: ADMIN_INPUT.email,
  });

  assert.equal(count, 1);
});
