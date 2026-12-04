
import { AUTH_COOKIE_NAME } from "../middleware/requireAuth.js";

// Authentication cookie lifetime in milliseconds
const COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;

// Shared authentication cookie configuration
function getCookieOptions() {
  const isProduction =
    process.env.NODE_ENV === "production";

  const sameSite = (
    process.env.COOKIE_SAME_SITE || "lax"
  ).toLowerCase();

  if (!["lax", "strict", "none"].includes(sameSite)) {
    throw new Error("Invalid COOKIE_SAME_SITE configuration.");
  }

  if (sameSite === "none" && !isProduction) {
    throw new Error(
      "SameSite=None requires secure HTTPS configuration."
    );
  }

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: sameSite,
    path: "/",
  };
}

// Store the authentication token in a cookie
export function setAuthCookie(res, token) {
  return res.cookie(
    AUTH_COOKIE_NAME,
    token,
    {
      ...getCookieOptions(),
      maxAge: COOKIE_MAX_AGE,
    }
  );
}

// Remove the authentication cookie
export function clearAuthCookie(res) {
  return res.clearCookie(
    AUTH_COOKIE_NAME,
    getCookieOptions()
  );
}
