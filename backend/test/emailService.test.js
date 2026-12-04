
import { beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import nodemailer from "nodemailer";

import { sendEmail } from "../src/services/emailService.js";

// Synthetic email data
const EMAIL = {
  to: "test@example.com",
  subject: "Omnia test",
  text: "Testing the shared email service.",
};

const ENV_KEYS = [
  "NODE_ENV",
  "EMAIL_MODE",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "EMAIL_FROM",
];

let originalEnv;

// Configure isolated environment before each test
beforeEach(() => {
  originalEnv = Object.fromEntries(
    ENV_KEYS.map(key => [key, process.env[key]])
  );

  for (const key of ENV_KEYS) {
    delete process.env[key];
  }

  process.env.NODE_ENV = "test";
  process.env.EMAIL_MODE = "test";
});

// Restore environment after each test
afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = originalEnv[key];
    }
  }
});

// Configure synthetic SMTP credentials
function configureSMTP() {
  process.env.EMAIL_MODE = "smtp";
  process.env.SMTP_HOST = "smtp.example.com";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USER = "test@example.com";
  process.env.SMTP_PASS = "synthetic-test-password";
  process.env.EMAIL_FROM = "omnia@example.com";
}

// Test 1: Offline email generation
test("Generates an offline email without delivery", async () => {
  const result = await sendEmail(EMAIL);

  assert.equal(result.mode, "test");
  assert.equal(result.sent, false);
  assert.ok(result.messageId);

  assert.equal(
    result.message.to[0].address,
    EMAIL.to
  );

  assert.equal(
    result.message.from.address,
    "omnia@example.com"
  );

  assert.equal(result.message.subject, EMAIL.subject);
  assert.equal(result.message.text, EMAIL.text);
});

// Test 2: Password reset email
test("Preserves password reset email content", async () => {
  const resetLink =
    "https://example.com/reset-password?token=test-token";

  const result = await sendEmail({
    ...EMAIL,
    subject: "Reset your Omnia password",
    text: `Reset your password: ${resetLink}`,
  });

  assert.equal(
    result.message.subject,
    "Reset your Omnia password"
  );

  assert.ok(
    result.message.text.includes(resetLink)
  );
});

// Test 3: Reservation email
test("Preserves reservation confirmation content", async () => {
  const code = "K7Q2MZ";

  const managementLink =
    `https://example.com/wishlist/test-registry/manage?code=${code}`;

  const result = await sendEmail({
    ...EMAIL,
    subject: "Omnia Reservation Confirmation",
    text: `Reservation code: ${code}\nManage: ${managementLink}`,
  });

  assert.ok(result.message.text.includes(code));
  assert.ok(result.message.text.includes(managementLink));
});

// Test 4: Invalid recipients
test("Rejects invalid and multiple recipients", async () => {
  const invalidRecipients = [
    "",
    undefined,
    "invalid-email",
    "first@example.com,second@example.com",
    "test@example.com\r\nBcc: unwanted@example.com",
  ];

  for (const to of invalidRecipients) {
    await assert.rejects(
      () => sendEmail({ ...EMAIL, to }),
      /A valid recipient email is required/
    );
  }
});

// Test 5: Subject validation
test("Rejects invalid subjects and header injection", async () => {
  const invalidSubjects = [
    "",
    "   ",
    undefined,
    "Hello\r\nBcc: unwanted@example.com",
  ];

  for (const subject of invalidSubjects) {
    await assert.rejects(
      () => sendEmail({ ...EMAIL, subject }),
      /A valid email subject is required/
    );
  }
});

// Test 6: Email content validation
test("Rejects missing email content", async () => {
  for (const text of ["", "   ", undefined]) {
    await assert.rejects(
      () => sendEmail({ ...EMAIL, text }),
      /Email content is required/
    );
  }
});

// Test 7: Invalid email mode
test("Rejects invalid email configuration mode", async () => {
  process.env.EMAIL_MODE = "invalid";

  await assert.rejects(
    () => sendEmail(EMAIL),
    /Invalid EMAIL_MODE configuration/
  );
});

// Test 8: Production test mode
test("Prohibits simulated email delivery in production", async () => {
  process.env.NODE_ENV = "production";

  await assert.rejects(
    () => sendEmail(EMAIL),
    /Test email mode is not allowed in production/
  );
});

// Test 9: Missing SMTP configuration
test("Rejects incomplete SMTP configuration", async () => {
  process.env.EMAIL_MODE = "smtp";

  await assert.rejects(
    () => sendEmail(EMAIL),
    /SMTP configuration is incomplete/
  );
});

// Test 10: Invalid SMTP port
test("Rejects invalid SMTP ports", async () => {
  configureSMTP();

  for (const port of ["invalid", "0", "-1", "65536", "1.5"]) {
    process.env.SMTP_PORT = port;

    await assert.rejects(
      () => sendEmail(EMAIL),
      /Invalid SMTP port/
    );
  }
});

// Test 11: Invalid sender
test("Rejects invalid sender addresses", async () => {
  configureSMTP();

  process.env.EMAIL_FROM = "invalid-sender";

  await assert.rejects(
    () => sendEmail(EMAIL),
    /Invalid sender email address/
  );
});

// Test 12: Successful SMTP acceptance
test("Configures encrypted SMTP and handles accepted messages", async (t) => {
  configureSMTP();

  const configurations = [];

  t.mock.method(
    nodemailer,
    "createTransport",
    options => {
      configurations.push(options);

      return {
        async sendMail(message) {
          assert.equal(message.to, EMAIL.to);

          return {
            accepted: [EMAIL.to],
            messageId: "mock-message-id",
          };
        },
      };
    }
  );

  const result = await sendEmail(EMAIL);

  assert.equal(result.mode, "smtp");
  assert.equal(result.sent, true);
  assert.equal(result.messageId, "mock-message-id");

  // Port 587 requires STARTTLS
  assert.equal(configurations[0].secure, false);
  assert.equal(configurations[0].requireTLS, true);
  assert.equal(configurations[0].disableFileAccess, true);
  assert.equal(configurations[0].disableUrlAccess, true);
  assert.equal(configurations[0].logger, false);
  assert.equal(configurations[0].debug, false);

  // Port 465 uses implicit TLS
  process.env.SMTP_PORT = "465";

  await sendEmail(EMAIL);

  assert.equal(configurations[1].secure, true);
});

// Test 13: SMTP failure handling
test("SMTP failures do not expose sensitive information", async (t) => {
  configureSMTP();

  t.mock.method(
    nodemailer,
    "createTransport",
    () => ({
      async sendMail() {
        throw new Error(
          "SMTP failure containing synthetic-test-password"
        );
      },
    })
  );

  await assert.rejects(
    () => sendEmail(EMAIL),
    {
      message: "Unable to send email.",
    }
  );
});

// Test 14: SMTP recipient rejection
test("Rejects messages not accepted by the SMTP server", async (t) => {
  configureSMTP();

  t.mock.method(
    nodemailer,
    "createTransport",
    () => ({
      async sendMail() {
        return {
          accepted: [],
          rejected: [EMAIL.to],
          messageId: "mock-rejected-message",
        };
      },
    })
  );

  await assert.rejects(
    () => sendEmail(EMAIL),
    {
      message: "Unable to send email.",
    }
  );
});
