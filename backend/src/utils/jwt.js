
import jwt from "jsonwebtoken";

// JWT configuration
const JWT_EXPIRATION = "24h";
const JWT_ALGORITHM = "HS256";

// Retrieve the secret from environment variables
function getJwtSecret() {
  const secret = process.env.SESSION_SECRET;

  if (
    !secret ||
    secret.trim().length < 32 ||
    secret === "REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS"
  ) {
    throw new Error("JWT secret is missing or insecure.");
  }

  return secret;
}

// Generate an authentication token
export function generateToken(user) {
  const userId = user?.id ?? user?._id;
  const tokenVersion = user?.tokenVersion;

  if (
    typeof userId !== "string" ||
    !userId.trim() ||
    !Number.isSafeInteger(tokenVersion) ||
    tokenVersion < 0
  ) {
    throw new Error("Invalid user data for token generation.");
  }

  return jwt.sign(
    {
      userId: String(userId),
      tokenVersion: tokenVersion,
    },
    getJwtSecret(),
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: JWT_EXPIRATION,
    }
  );
}

// Verify an authentication token
export function verifyToken(token) {
  if (typeof token !== "string" || !token.trim()) {
    throw new Error("Authentication token is required.");
  }

  const payload = jwt.verify(
    token,
    getJwtSecret(),
    {
      algorithms: [JWT_ALGORITHM],
    }
  );

  if (
    typeof payload !== "object" ||
    payload === null ||
    typeof payload.userId !== "string" ||
    !payload.userId.trim() ||
    !Number.isSafeInteger(payload.tokenVersion) ||
    payload.tokenVersion < 0 ||
    !Number.isSafeInteger(payload.exp)
  ) {
    throw new Error("Invalid authentication token payload.");
  }

  return payload;
}
