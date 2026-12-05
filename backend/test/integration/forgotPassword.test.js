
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
import { hashPassword } from "../../src/utils/password.js";

import {
  generateResetToken,
  hashResetToken,
  isValidResetToken,
} from "../../src/utils/resetToken.js";

let mongoServer;
let app;
let passwordHash;
let testOwner;
let clientNumber = 0;

const OWNER_EMAIL = "owner@example.com";
const CLIENT_ORIGIN = "http://localhost:5173";

const NEUTRAL_RESPONSE = {
  success: true,
  data: null,
  message:
    "If an account exists with this email, a password reset link will be sent.",
};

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

  // Trust a simulated proxy only in the test application.
  process.env.TRUST_PROXY_HOPS = "1";

  mongoServer =
    await MongoMemoryServer.create();

  await mongoose.connect(
    mongoServer.getUri(),
    {
      dbName: "omnia_forgot_password_test",
    }
  );

  await User.init();

  passwordHash = await hashPassword(
    "ExistingPassword123"
  );

  app = createApp();
});

beforeEach(async () => {
  await User.deleteMany({});

  // Give each test an independent rate-limit quota.
  clientNumber++;

  testOwner = await User.create({
    name: "Test Owner",
    email: OWNER_EMAIL,
    passwordHash,
    role: "owner",
    status: "active",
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

// Send a forgot-password API request
function requestReset(email = OWNER_EMAIL) {
  return request(app)
    .post("/api/auth/forgot-password")
    .set(
      "X-Forwarded-For",
      `192.0.2.${clientNumber}`
    )
    .set("Origin", CLIENT_ORIGIN)
    .set("X-Omnia-CSRF", "1")
    .send({ email });
}

// Retrieve hidden password reset fields
async function getResetFields() {
  return User.findById(testOwner._id)
    .select(
      "+passwordResetTokenHash +passwordResetExpiresAt"
    )
    .lean();
}

// Mock email delivery and capture generated messages
function mockEmail(t, sendMailImplementation) {
  const messages = [];

  t.mock.method(
    nodemailer,
    "createTransport",
    () => ({
      async sendMail(message) {
        messages.push(message);

        if (sendMailImplementation) {
          return sendMailImplementation(message);
        }

        return {
          messageId: "test-message-id",
          message: JSON.stringify(message),
        };
      },
    })
  );

  return messages;
}

// Extract the reset token from a generated email
function extractResetToken(message) {
  const link = message.text.match(
    /http:\/\/localhost:5173\/reset-password\?token=[a-f0-9]{64}/
  )?.[0];

  assert.ok(link);

  const url = new URL(link);

  return url.searchParams.get("token");
}

// ==============================
// Forgot-password integration tests
// ==============================

test("Generates a secure reset link and stores only its hash", async (t) => {
  const messages = mockEmail(t);

  const beforeRequest = Date.now();

  const response = await requestReset();

  assert.equal(response.status, 200);

  assert.deepEqual(
    response.body,
    NEUTRAL_RESPONSE
  );

  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, OWNER_EMAIL);

  assert.equal(
    messages[0].subject,
    "Reset your Omnia password"
  );

  const token = extractResetToken(messages[0]);

  assert.equal(
    isValidResetToken(token),
    true
  );

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    hashResetToken(token)
  );

  assert.notEqual(
    storedUser.passwordResetTokenHash,
    token
  );

  // Verify the 30-minute expiration
  const expiration =
    storedUser.passwordResetExpiresAt.getTime();

  assert.ok(
    expiration >=
      beforeRequest + 30 * 60 * 1000
  );

  assert.ok(
    expiration <=
      Date.now() + 30 * 60 * 1000
  );

  // The API response must not expose the reset token
  assert.equal(
    JSON.stringify(response.body).includes(token),
    false
  );

  assert.equal(
    JSON.stringify(response.body).includes(
      storedUser.passwordResetTokenHash
    ),
    false
  );

  assert.equal(
    response.headers["set-cookie"],
    undefined
  );
});

test("Normalizes the submitted email address", async (t) => {
  const messages = mockEmail(t);

  const response = await requestReset(
    "  OWNER@EXAMPLE.COM  "
  );

  assert.equal(response.status, 200);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, OWNER_EMAIL);

  const storedUser = await getResetFields();

  assert.ok(storedUser.passwordResetTokenHash);
});

test("Existing and nonexistent accounts receive identical responses", async (t) => {
  const messages = mockEmail(t);

  const existingResponse =
    await requestReset();

  const unknownResponse =
    await requestReset("unknown@example.com");

  assert.equal(existingResponse.status, 200);
  assert.equal(unknownResponse.status, 200);

  assert.deepEqual(
    existingResponse.body,
    unknownResponse.body
  );

  // Only the existing account receives an email
  assert.equal(messages.length, 1);

  assert.equal(
    await User.countDocuments(),
    1
  );
});

test("Suspended accounts cannot receive password reset tokens", async (t) => {
  const messages = mockEmail(t);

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

  assert.equal(response.status, 200);

  assert.deepEqual(
    response.body,
    NEUTRAL_RESPONSE
  );

  assert.equal(messages.length, 0);

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );

  assert.equal(
    storedUser.passwordResetExpiresAt,
    null
  );
});

test("Rejects missing and invalid email addresses", async (t) => {
  const messages = mockEmail(t);

  for (const email of [
    "",
    "   ",
    "invalid-email",
    123,
  ]) {
    const response = await requestReset(email);

    assert.equal(response.status, 400);
    assert.ok(response.body.errors.email);
  }

  assert.equal(messages.length, 0);

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );
});

test("Repeated requests replace previously issued tokens", async (t) => {
  const messages = mockEmail(t);

  const firstResponse = await requestReset();

  assert.equal(firstResponse.status, 200);

  const firstUser = await getResetFields();

  const firstHash =
    firstUser.passwordResetTokenHash;

  const secondResponse = await requestReset();

  assert.equal(secondResponse.status, 200);

  const secondUser = await getResetFields();

  const secondHash =
    secondUser.passwordResetTokenHash;

  assert.equal(messages.length, 2);

  assert.notEqual(firstHash, secondHash);

  assert.equal(
    hashResetToken(
      extractResetToken(messages[1])
    ),
    secondHash
  );

  assert.notEqual(
    hashResetToken(
      extractResetToken(messages[0])
    ),
    secondHash
  );
});

test("Sensitive reset fields are excluded from ordinary queries", async (t) => {
  mockEmail(t);

  const response = await requestReset();

  assert.equal(response.status, 200);

  const ordinaryUser = await User.findById(
    testOwner._id
  ).lean();

  assert.equal(
    "passwordResetTokenHash" in ordinaryUser,
    false
  );

  assert.equal(
    "passwordResetExpiresAt" in ordinaryUser,
    false
  );

  const storedUser = await getResetFields();

  assert.ok(storedUser.passwordResetTokenHash);
  assert.ok(storedUser.passwordResetExpiresAt);
});

test("Email delivery failure clears the undelivered token", async (t) => {
  mockEmail(t, async () => {
    throw new Error(
      "Simulated email delivery failure"
    );
  });

  const response = await requestReset();

  assert.equal(response.status, 200);

  assert.deepEqual(
    response.body,
    NEUTRAL_RESPONSE
  );

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );

  assert.equal(
    storedUser.passwordResetExpiresAt,
    null
  );

  assert.equal(await User.countDocuments(), 1);
});

test("Failed email cleanup does not invalidate a newer reset token", async (t) => {
  const newerReset = generateResetToken();

  mockEmail(t, async () => {
    // Simulate a newer request updating the account
    // before the original email delivery fails.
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

    throw new Error(
      "Simulated earlier email failure"
    );
  });

  const response = await requestReset();

  assert.equal(response.status, 200);

  assert.deepEqual(
    response.body,
    NEUTRAL_RESPONSE
  );

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    newerReset.tokenHash
  );

  assert.equal(
    storedUser.passwordResetExpiresAt.getTime(),
    newerReset.expiresAt.getTime()
  );
});

test("Rejects requests without CSRF protection", async (t) => {
  const messages = mockEmail(t);

  const response = await request(app)
    .post("/api/auth/forgot-password")
    .send({
      email: OWNER_EMAIL,
    });

  assert.equal(response.status, 403);
  assert.equal(messages.length, 0);

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );
});

test("Rejects requests from untrusted origins", async (t) => {
  const messages = mockEmail(t);

  const response = await request(app)
    .post("/api/auth/forgot-password")
    .set("Origin", "https://untrusted.example.com")
    .set("X-Omnia-CSRF", "1")
    .send({
      email: OWNER_EMAIL,
    });

  assert.equal(response.status, 403);
  assert.equal(messages.length, 0);

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );
});

test("Enforces password recovery rate limiting", async (t) => {
  const messages = mockEmail(t);

  for (let i = 0; i < 5; i++) {
    const response = await requestReset(
      "invalid-email"
    );

    assert.equal(response.status, 400);
  }

  const response = await requestReset();

  assert.equal(response.status, 429);

  assert.equal(
    response.body.message,
    "Too many password reset requests. Please try again later."
  );

  assert.ok(response.headers["retry-after"]);

  assert.equal(
    response.headers["cache-control"],
    "no-store"
  );

  assert.equal(messages.length, 0);

  const storedUser = await getResetFields();

  assert.equal(
    storedUser.passwordResetTokenHash,
    null
  );
});
