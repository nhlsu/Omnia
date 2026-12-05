
import { User } from "../models/User.js";

import {
  generateResetToken,
} from "../utils/resetToken.js";

import {
  sendEmail,
} from "../services/emailService.js";

import {
  sendSuccess,
  sendError,
} from "../utils/apiResponse.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Return the same message regardless of account existence
const RESET_RESPONSE_MESSAGE =
  "If an account exists with this email, a password reset link will be sent.";

// Construct a reset link using trusted server configuration
function buildResetLink(token) {
  const clientOrigin =
    process.env.CLIENT_ORIGIN ||
    "http://localhost:5173";

  const origin = new URL(clientOrigin);

  if (
    !["http:", "https:"].includes(origin.protocol) ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  ) {
    throw new Error("Invalid client origin configuration.");
  }

  // Require HTTPS in production
  if (
    process.env.NODE_ENV === "production" &&
    origin.protocol !== "https:"
  ) {
    throw new Error(
      "Password reset links require HTTPS in production."
    );
  }

  const resetUrl = new URL(
    "/reset-password",
    origin
  );

  resetUrl.searchParams.set(
    "token",
    token
  );

  return resetUrl.toString();
}

// Request a password reset
export async function forgotPassword(req, res, next) {
  try {
    // 1. Extract and normalize the submitted email
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    // 2. Validate the submitted email
    if (!email) {
      return sendError(
        res,
        400,
        "Validation failed",
        {
          email: "Email is required.",
        }
      );
    }

    if (!EMAIL_PATTERN.test(email)) {
      return sendError(
        res,
        400,
        "Validation failed",
        {
          email: "Please enter a valid email.",
        }
      );
    }

    // 3. Generate secure password reset information
    const {
      token,
      tokenHash,
      expiresAt,
    } = generateResetToken();

    const resetLink = buildResetLink(token);

    // 4. Store the hashed token for an active account
    const user = await User.findOneAndUpdate(
      {
        email,
        status: "active",
      },
      {
        $set: {
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: expiresAt,
        },
      },
      {
        returnDocument: "after",
      }
    ).select("_id email").lean();

    // 5. Return a neutral response for nonexistent
    // or suspended accounts
    if (!user) {
      return sendSuccess(
        res,
        null,
        RESET_RESPONSE_MESSAGE,
        200
      );
    }

    // 6. Send the password reset email
    try {
      await sendEmail({
        to: user.email,
        subject: "Reset your Omnia password",
        text: [
          "Hello,",
          "",
          "We received a request to reset your Omnia password.",
          "",
          "Use the following link to set a new password:",
          resetLink,
          "",
          "This link expires after 30 minutes and can only be used once.",
          "",
          "If you did not request a password reset, you can ignore this email.",
          "",
          "The Omnia Team",
        ].join("\n"),
      });

    } catch {
      // Remove only the token associated with this request.
      // Do not invalidate a newer concurrent reset request.
      await User.updateOne(
        {
          _id: user._id,
          passwordResetTokenHash: tokenHash,
        },
        {
          $set: {
            passwordResetTokenHash: null,
            passwordResetExpiresAt: null,
          },
        }
      );

      // Never log the reset token or SMTP credentials
      console.error(
        "Password reset email delivery failed."
      );
    }

    // 7. Return a neutral response
    return sendSuccess(
      res,
      null,
      RESET_RESPONSE_MESSAGE,
      200
    );

  } catch (error) {
    return next(error);
  }
}
