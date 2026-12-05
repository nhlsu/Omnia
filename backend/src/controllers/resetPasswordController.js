
import { User } from "../models/User.js";

import {
  validateResetPasswordInput,
} from "../utils/authValidation.js";

import {
  hashResetToken,
} from "../utils/resetToken.js";

import {
  hashPassword,
} from "../utils/password.js";

import {
  clearAuthCookie,
} from "../utils/authCookie.js";

import {
  sendSuccess,
  sendError,
} from "../utils/apiResponse.js";

// Return a consistent error for invalid,
// expired, or previously used reset tokens
function sendExpiredLinkError(res) {
  return sendError(
    res,
    400,
    "This link has expired",
    {
      token: "This link has expired",
    }
  );
}

// Reset the account password
export async function resetPassword(req, res, next) {
  try {
    // 1. Validate submitted reset information
    const { data, errors } =
      validateResetPasswordInput(req.body);

    if (!data) {
      if (errors.token) {
        return sendExpiredLinkError(res);
      }

      return sendError(
        res,
        400,
        "Validation failed",
        errors
      );
    }

    const { token, password } = data;

    // 2. Hash the submitted reset token
    const tokenHash =
      hashResetToken(token);

    // 3. Check whether a valid reset token exists
    const user = await User.exists({
      passwordResetTokenHash: tokenHash,

      passwordResetExpiresAt: {
        $gt: new Date(),
      },

      status: "active",
    });

    if (!user) {
      return sendExpiredLinkError(res);
    }

    // 4. Hash the new password
    const passwordHash =
      await hashPassword(password);

    // 5. Atomically update the password and consume
    // the reset token
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,

        passwordResetTokenHash: tokenHash,

        passwordResetExpiresAt: {
          $gt: new Date(),
        },

        status: "active",
      },
      {
        $set: {
          passwordHash,

          passwordResetTokenHash: null,

          passwordResetExpiresAt: null,

          failedAttempts: 0,

          lockedUntil: null,
        },

        // Invalidate all previously issued JWTs
        $inc: {
          tokenVersion: 1,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("_id").lean();

    // The token may have expired or been consumed
    // while the new password was being hashed
    if (!updatedUser) {
      return sendExpiredLinkError(res);
    }

    // 6. Clear the existing authentication cookie
    clearAuthCookie(res);

    // 7. Return a successful response
    return sendSuccess(
      res,
      null,
      "Password reset successful. Please log in with your new password.",
      200
    );

  } catch (error) {
    return next(error);
  }
}
