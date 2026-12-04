
import bcrypt from "bcrypt";

// Password hashing configuration
const SALT_ROUNDS = 12;
const MAX_PASSWORD_BYTES = 72;

// Generate a secure password hash
export async function hashPassword(password) {
  if (
    typeof password !== "string" ||
    password.length === 0
  ) {
    throw new Error("Password is required.");
  }

  if (
    Buffer.byteLength(password, "utf8") >
    MAX_PASSWORD_BYTES
  ) {
    throw new Error("Password exceeds 72 bytes.");
  }

  return await bcrypt.hash(password, SALT_ROUNDS);
}

// Compare a password with its stored hash
export async function comparePassword(password, passwordHash) {
  if (
    typeof password !== "string" ||
    typeof passwordHash !== "string" ||
    !password ||
    !passwordHash ||
    Buffer.byteLength(password, "utf8") >
      MAX_PASSWORD_BYTES
  ) {
    return false;
  }

  return await bcrypt.compare(password, passwordHash);
}
