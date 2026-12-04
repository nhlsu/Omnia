
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { verifyToken } from "../utils/jwt.js";
import { clearAuthCookie } from "../utils/authCookie.js";
import { AUTH_COOKIE_NAME } from "../middleware/requireAuth.js";
import { sendSuccess } from "../utils/apiResponse.js";

// Log out and invalidate existing authentication tokens
export async function logout(req, res, next) {
  try {
    // 1. Retrieve the authentication token
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    if (typeof token === "string" && token.trim()) {
      let payload;

      // 2. Verify the token before invalidating it
      try {
        payload = verifyToken(token);
      } catch (error) {
        if (
          !(error instanceof jwt.JsonWebTokenError) &&
          error.message !== "Invalid authentication token payload."
        ) {
          throw error;
        }
      }

      // 3. Invalidate the token if it is still valid
      if (payload) {
        await User.updateOne(
          {
            _id: payload.userId,
            tokenVersion: payload.tokenVersion,
          },
          {
            $inc: {
              tokenVersion: 1,
            },
          }
        );
      }
    }

    // 4. Remove the authentication cookie
    clearAuthCookie(res);

    // 5. Return the logout response
    return sendSuccess(
      res,
      null,
      "Logout successful",
      200
    );

  } catch (error) {
    return next(error);
  }
}
