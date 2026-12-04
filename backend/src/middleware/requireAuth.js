
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { verifyToken } from "../utils/jwt.js";
import { sendError } from "../utils/apiResponse.js";

// Shared authentication cookie name
export const AUTH_COOKIE_NAME = "omnia_auth";

// Authenticate requests before accessing protected routes
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  // Reject requests without authentication
  if (typeof token !== "string" || !token.trim()) {
    return sendError(res, 401, "Login required");
  }

  let payload;

  // Verify the JWT
  try {
    payload = verifyToken(token);
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.NotBeforeError ||
      error.message === "Invalid authentication token payload."
    ) {
      return sendError(
        res,
        401,
        "Invalid or expired authentication token"
      );
    }

    return next(error);
  }

  try {
    // Retrieve the current user from MongoDB
    const user = await User.findById(payload.userId)
      .select("_id role status tokenVersion")
      .lean();

    // Reject deleted or nonexistent accounts
    if (!user) {
      return sendError(res, 401, "Login required");
    }

    // Reject suspended accounts
    if (user.status !== "active") {
      return sendError(
        res,
        403,
        "Your account is suspended. Contact support."
      );
    }

    // Reject previously invalidated tokens
    if (user.tokenVersion !== payload.tokenVersion) {
      return sendError(
        res,
        401,
        "Session expired. Please log in again."
      );
    }

    // Shared authentication interface
    req.user = {
      id: String(user.id ?? user._id),
      role: user.role,
      status: user.status,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}
