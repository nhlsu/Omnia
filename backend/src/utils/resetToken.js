
import crypto from "node:crypto";

// Password reset token configuration
const RESET_TOKEN_BYTES = 32;

const RESET_TOKEN_EXPIRATION =
  30 * 60 * 1000;

// A 32-byte token contains 64 hexadecimal characters
const RESET_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

// Validate the format of a password reset token
export function isValidResetToken(token) {
  return (
    typeof token === "string" &&
    token.length === 64 &&
    RESET_TOKEN_PATTERN.test(token)
  );
}

// Hash a password reset token before storing it
export function hashResetToken(token) {
  if (!isValidResetToken(token)) {
    throw new Error(
      "Invalid password reset token."
    );
  }

  return crypto
    .createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

// Generate a secure password reset token
export function generateResetToken() {
  // 1. Generate a cryptographically secure random token
  const token = crypto
    .randomBytes(RESET_TOKEN_BYTES)
    .toString("hex");

  // 2. Hash the token for database storage
  const tokenHash = hashResetToken(token);

  // 3. Calculate the expiration timestamp
  const expiresAt = new Date(
    Date.now() + RESET_TOKEN_EXPIRATION
  );

  // 4. Return the generated reset information
  return {
    token,
    tokenHash,
    expiresAt,
  };
}
