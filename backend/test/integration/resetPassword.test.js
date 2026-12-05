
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
import nodemailer from "nodemailer";

import {
  MongoMemoryServer,
} from "mongodb-memory-server";

import { createApp } from "../../src/app.js";
import { User } from "../../src/models/User.js";

import {
  hashPassword,
  comparePassword,
} from "../../src/utils/password.js";

import {
  generateResetToken,
} from "../../src/utils/resetToken.js";

import {
  generateToken,
} from "../../src/utils/jwt.js";

let mongoServer;
let app;
let passwordHash;
let testOwner;
let resetInformation;
let clientNumber = 0;

const OWNER_EMAIL = "owner@example.com";
const OLD_PASSWORD = "ExistingPassword123";
const NEW_PASSWORD = "NewPassword123";
const CLIENT_ORIGIN = "http://localhost:5173";

// ==============================
// Test setup and cleanup
// ==============================

before(async () => {
  process.env.NODE_ENV = "test";

  process.env.SESSION_SECRET =
    crypto.randomBytes(48).toString("hex");

  process.env.CLIENT_ORIGIN = CLIENT_ORIGIN;
  process.env.COOKIE_SAME_SITE = "lax";
  process.env.EMAIL_MODE = "test";

  // Simulated proxy for isolated test rate limits
  process.env.TRUST_PROXY_HOPS = "1";

  mongoServer =
    await MongoMemoryServer.create();

  await mongoose.connect(
    mongoServer.getUri(),
    {
      dbName: "omnia_reset_password_test",
    }
  );

  await User.init();

  passwordHash = await hashPassword(
    OLD_PASSWORD
  );

  app = createApp();
});

beforeEach(async () => {
  await User.deleteMany({});

  clientNumber++;

  resetInformation = generateResetToken();

  testOwner = await User.create({
    name: "Test Owner",
    email: OWNER_EMAIL,
    passwordHash,
    role: "owner",
    status: "active",
    tokenVersion: 0,

    passwordResetTokenHash:
      resetInformation.tokenHash,

    passwordResetExpiresAt:
      resetInformation.expiresAt,
  });
});

after(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

// ==============================
// Test helpers
// ==============================

// Submit a password reset request
function requestReset(changes = {}) {
  return request(app)
    .post("/api/auth/reset-password")
    .set(
      "X-Forwarded-For",
      `192.0.2.${clientNumber}`
    )
    .set("Origin", CLIENT_ORIGIN)
    .set("X-Omnia-CSRF", "1")
    .send({
      token: resetInformation.token,
      password: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
      ...changes,
    });
}

// Retrieve sensitive account fields for testing
async function getStoredUser() {
  return User.findById(testOwner._id)
    .select(
      "+passwordHash " +
      "+passwordResetTokenHash " +
      "+passwordResetExpiresAt"
    )
    .lean();
}

// Attempt to log in with a specified password
function requestLogin(password) {
  return request(app)
    .post("/api/auth/login")
    .set(
      "X-Forwarded-For",
      `192.0.2.${clientNumber}`
    )
    .set("X-Omnia-CSRF", "1")
    .send({
      email: OWNER_EMAIL,
      password,
    });
}

// Verify the consistent expired-link response
function assertExpiredLink(response) {
  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);

  assert.equal(
    response.body.message,
    "This link has expired"
  );

  assert.equal(
    response.body.errors.token,
    "This link has expired"
  );
}

// ==============================
// Integration tests
// ==============================

test("Successfully resets an account password", async () => {
  const response = await requestReset();

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data, null);

  const storedUser = await getStoredUser();

  assert.equal(
    await comparePassword(
      NEW_PASSWORD,
      storedUser.passwordHash
    ),
    true
  );

  assert.notEqual(
    storedUser.passwordHash,
    NEW_PASSWORD
  );

  assert.equal(
    await comparePassword(
      OLD_PASSWORD,
      storedUser.passwordHash
    ),
    false
  );

  // Sensitive information must not appear
  // in the response.
  assert.equal(
    JSON.stringify(response.body)
      .includes(NEW_PASSWORD),
    false
  );

  assert.equal(
    JSON.stringify(response.body)
      .includes(resetInformation.token),
    false
  );

  assert.equal(
    JSON.stringify(response.body)
      .includes(storedUser.passwordHash),
    false
  );
});

test("Consumes the reset token after successful password reset", async () => {
  const response = await requestReset();

  assert.equal(response.status, 200);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );

  assert.equal(
    storedUser.passwordResetExpiresAt,
    null
  );
});

test("Rejects reuse of a consumed reset token", async () => {
  const firstResponse =
    await requestReset();

  assert.equal(firstResponse.status, 200);

  const secondResponse =
    await requestReset({
      password: "AnotherPassword123",
      confirmPassword: "AnotherPassword123",
    });

  assertExpiredLink(secondResponse);

  const storedUser = await getStoredUser();

  assert.equal(
    await comparePassword(
      NEW_PASSWORD,
      storedUser.passwordHash
    ),
    true
  );
});

test("Rejects expired reset tokens", async () => {
  await User.updateOne(
    { _id: testOwner._id },
    {
      $set: {
        passwordResetExpiresAt:
          new Date(Date.now() - 1000),
      },
    }
  );

  const response = await requestReset();

  assertExpiredLink(response);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );
});

test("Rejects unknown and malformed reset tokens", async () => {
  for (const token of [
    "",
    "invalid-token",
    generateResetToken().token,
  ]) {
    const response = await requestReset({
      token,
    });

    assertExpiredLink(response);
  }

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );
});

test("Rejects superseded reset tokens", async () => {
  const newerReset = generateResetToken();

  await User.updateOne(
    { _id: testOwner._id },
    {
      $set: {
        passwordResetTokenHash:
          newerReset.tokenHash,

        passwordResetExpiresAt:
          newerReset.expiresAt,
      },
    }
  );

  const oldResponse = await requestReset();

  assertExpiredLink(oldResponse);

  const newResponse = await requestReset({
    token: newerReset.token,
  });

  assert.equal(newResponse.status, 200);
});

test("Prevents suspended accounts from resetting passwords", async () => {
  await User.updateOne(
    { _id: testOwner._id },
    {
      $set: {
        status: "suspended",
        suspensionReason: "Test suspension",
      },
    }
  );

  const response = await requestReset();

  assertExpiredLink(response);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );

  assert.equal(
    storedUser.status,
    "suspended"
  );
});

test("Rejects invalid passwords without consuming valid tokens", async () => {
  for (const password of [
    "",
    "Abc123",
    "abcdefgh",
    "12345678",
    "A1" + "a".repeat(71),
  ]) {
    const response = await requestReset({
      password,
      confirmPassword: password,
    });

    assert.equal(response.status, 400);
    assert.ok(response.body.errors.password);
  }

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordResetTokenHash,
    resetInformation.tokenHash
  );

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );
});

test("Rejects mismatched password confirmation", async () => {
  const response = await requestReset({
    confirmPassword: "DifferentPassword123",
  });

  assert.equal(response.status, 400);

  assert.ok(
    response.body.errors.confirmPassword
  );

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordResetTokenHash,
    resetInformation.tokenHash
  );
});

test("Invalidates existing authentication sessions", async () => {
  const oldJwt = generateToken(testOwner);

  const beforeReset = await request(app)
    .get("/api/auth/me")
    .set("Cookie", `omnia_auth=${oldJwt}`);

  assert.equal(beforeReset.status, 200);

  const response = await requestReset();

  assert.equal(response.status, 200);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.tokenVersion,
    1
  );

  const afterReset = await request(app)
    .get("/api/auth/me")
    .set("Cookie", `omnia_auth=${oldJwt}`);

  assert.equal(afterReset.status, 401);
});

test("Clears failed login attempts and account lockout", async () => {
  await User.updateOne(
    { _id: testOwner._id },
    {
      $set: {
        failedAttempts: 4,
        lockedUntil:
          new Date(Date.now() + 15 * 60 * 1000),
      },
    }
  );

  const response = await requestReset();

  assert.equal(response.status, 200);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.failedAttempts,
    0
  );

  assert.equal(
    storedUser.lockedUntil,
    null
  );
});

test("Allows login with the new password and rejects the old password", async () => {
  const resetResponse = await requestReset();

  assert.equal(resetResponse.status, 200);

  const oldLogin = await requestLogin(
    OLD_PASSWORD
  );

  assert.equal(oldLogin.status, 401);

  const newLogin = await requestLogin(
    NEW_PASSWORD
  );

  assert.equal(newLogin.status, 200);

  assert.ok(
    newLogin.headers["set-cookie"]
  );
});

test("Clears the authentication cookie without automatic login", async () => {
  const response = await requestReset();

  assert.equal(response.status, 200);

  const cookies =
    response.headers["set-cookie"] || [];

  const clearedCookie = cookies.find(
    cookie => cookie.startsWith("omnia_auth=;")
  );

  assert.ok(clearedCookie);

  assert.match(
    clearedCookie,
    /HttpOnly/i
  );

  assert.match(
    clearedCookie,
    /Expires=Thu, 01 Jan 1970/i
  );

  assert.equal(response.body.data, null);
});

test("Only one concurrent request can consume the same reset token", async () => {
  const firstPassword =
    "FirstNewPassword123";

  const secondPassword =
    "SecondNewPassword123";

  const responses = await Promise.all([
    requestReset({
      password: firstPassword,
      confirmPassword: firstPassword,
    }),

    requestReset({
      password: secondPassword,
      confirmPassword: secondPassword,
    }),
  ]);

  const statuses = responses
    .map(response => response.status)
    .sort((a, b) => a - b);

  assert.deepEqual(
    statuses,
    [200, 400]
  );

  const winningPassword =
    responses[0].status === 200
      ? firstPassword
      : secondPassword;

  const storedUser = await getStoredUser();

  assert.equal(
    await comparePassword(
      winningPassword,
      storedUser.passwordHash
    ),
    true
  );

  assert.equal(
    storedUser.tokenVersion,
    1
  );

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );
});

test("Ignores unauthorized account fields", async () => {
  const response = await requestReset({
    role: "admin",
    status: "suspended",
    tokenVersion: 999,
    userId: "another-user",
    email: "other@example.com",
  });

  assert.equal(response.status, 200);

  const storedUser = await getStoredUser();

  assert.equal(storedUser.role, "owner");
  assert.equal(storedUser.status, "active");
  assert.equal(storedUser.email, OWNER_EMAIL);
  assert.equal(storedUser.tokenVersion, 1);
});

test("Rejects requests without CSRF protection", async () => {
  const response = await request(app)
    .post("/api/auth/reset-password")
    .send({
      token: resetInformation.token,
      password: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });

  assert.equal(response.status, 403);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );
});

test("Rejects requests from untrusted origins", async () => {
  const response = await request(app)
    .post("/api/auth/reset-password")
    .set("Origin", "https://untrusted.example.com")
    .set("X-Omnia-CSRF", "1")
    .send({
      token: resetInformation.token,
      password: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });

  assert.equal(response.status, 403);

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );
});

test("Enforces password reset rate limiting", async () => {
  for (let i = 0; i < 10; i++) {
    const response = await requestReset({
      token: "invalid-token",
    });

    assertExpiredLink(response);
  }

  const response = await requestReset();

  assert.equal(response.status, 429);

  assert.equal(
    response.body.message,
    "Too many password reset attempts. Please try again later."
  );

  assert.ok(
    response.headers["retry-after"]
  );

  assert.equal(
    response.headers["cache-control"],
    "no-store"
  );

  const storedUser = await getStoredUser();

  assert.equal(
    storedUser.passwordHash,
    passwordHash
  );
});

test("Completes the entire forgot-password and reset-password workflow", async (t) => {
  const messages = [];

  t.mock.method(
    nodemailer,
    "createTransport",
    () => ({
      async sendMail(message) {
        messages.push(message);

        return {
          messageId: "test-message-id",
          message: JSON.stringify(message),
        };
      },
    })
  );

  // 1. Request a new password reset link
  const forgotResponse = await request(app)
    .post("/api/auth/forgot-password")
    .set(
      "X-Forwarded-For",
      `192.0.2.${clientNumber}`
    )
    .set("X-Omnia-CSRF", "1")
    .send({
      email: OWNER_EMAIL,
    });

  assert.equal(forgotResponse.status, 200);
  assert.equal(messages.length, 1);

  // 2. Extract the token from the generated email
  const link = messages[0].text.match(
    /http:\/\/localhost:5173\/reset-password\?token=[a-f0-9]{64}/
  )?.[0];

  assert.ok(link);

  const token = new URL(link)
    .searchParams.get("token");

  // 3. Reset the password using the emailed token
  const resetResponse = await requestReset({
    token,
  });

  assert.equal(resetResponse.status, 200);

  // 4. Verify the new password works
  const loginResponse = await requestLogin(
    NEW_PASSWORD
  );

  assert.equal(loginResponse.status, 200);

  // 5. Verify the emailed token cannot be reused
  const reusedResponse = await requestReset({
    token,
  });

  assertExpiredLink(reusedResponse);
});
