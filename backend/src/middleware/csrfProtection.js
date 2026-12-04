
import { sendError } from "../utils/apiResponse.js";

// Shared CSRF header configuration
export const CSRF_HEADER_NAME = "X-Omnia-CSRF";
export const CSRF_HEADER_VALUE = "1";

// HTTP methods that should not modify server data
const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

// Protect state-changing requests from CSRF
export function csrfProtection(req, res, next) {
  // Allow safe HTTP methods
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Retrieve the trusted frontend origin
  const trustedOrigin =
    process.env.CLIENT_ORIGIN ||
    "http://localhost:5173";

  const origin = req.get("Origin");

  // Reject requests from untrusted origins
  if (origin !== undefined && origin !== trustedOrigin) {
    return sendError(
      res,
      403,
      "Untrusted request origin"
    );
  }

  // Retrieve the required custom header
  const csrfHeader = req.get(CSRF_HEADER_NAME);

  // Reject requests without the correct header
  if (csrfHeader !== CSRF_HEADER_VALUE) {
    return sendError(
      res,
      403,
      "CSRF protection validation failed"
    );
  }

  // Allow the validated request
  return next();
}
