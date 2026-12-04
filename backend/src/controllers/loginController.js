
import crypto from "node:crypto";
import { User } from "../models/User.js";
import { validateLoginInput } from "../utils/authValidation.js";
import { hashPassword, comparePassword } from "../utils/password.js";
import { generateToken } from "../utils/jwt.js";
import { setAuthCookie } from "../utils/authCookie.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

// Account lockout configuration
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000;
const MAX_UPDATE_RETRIES = 5;

let dummyHashPromise;

// Authenticate a user
export async function login(req, res, next) {
  try {
    // 1. Validate submitted credentials
    const { data, errors } = validateLoginInput(req.body);

    if (!data) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const { email, password } = data;

    for (let attempt = 0; attempt < MAX_UPDATE_RETRIES; attempt++) {
      // 2. Retrieve user and password hash
      const user = await User.findOne({ email })
        .select("+passwordHash")
        .lean();

      if (!user) {
        // Reduce timing differences for nonexistent accounts
        dummyHashPromise ??= hashPassword(
          crypto.randomBytes(32).toString("hex")
        );

        await comparePassword(password, await dummyHashPromise);

        return sendError(
          res, 401, "Email or password is incorrect."
        );
      }

      // 3. Verify the submitted password
      const passwordMatches = await comparePassword(
        password,
        user.passwordHash
      );

      // 4. Reject suspended accounts
      if (user.status !== "active") {
        if (!passwordMatches) {
          return sendError(
            res, 401, "Email or password is incorrect."
          );
        }

        return sendError(
          res, 403, "Your account is suspended. Contact support."
        );
      }

      // 5. Check whether the account is locked
      const now = Date.now();

      if (
        user.lockedUntil &&
        new Date(user.lockedUntil).getTime() > now
      ) {
        return sendError(
          res, 423, "Account locked. Try again after 15 minutes."
        );
      }

      // Require initialized authentication fields
      if (
        !Number.isSafeInteger(user.failedAttempts) ||
        user.failedAttempts < 0 ||
        !Number.isSafeInteger(user.tokenVersion) ||
        user.tokenVersion < 0
      ) {
        throw new Error("Account authentication fields are invalid.");
      }

      // Reset the counter after an expired lockout
      const previousFailures = user.lockedUntil
        ? 0
        : user.failedAttempts;

      // Prevent concurrent requests from overwriting changes
      const filter = {
        _id: user._id,
        email: user.email,
        status: "active",
        passwordHash: user.passwordHash,
        failedAttempts: user.failedAttempts,
        lockedUntil: user.lockedUntil ?? null,
        tokenVersion: user.tokenVersion,
      };

      // 6. Handle incorrect passwords
      if (!passwordMatches) {
        const failedAttempts = previousFailures + 1;

        const shouldLock =
          failedAttempts >= MAX_FAILED_ATTEMPTS;

        const updated = await User.findOneAndUpdate(
          filter,
          {
            $set: {
              failedAttempts: shouldLock ? 0 : failedAttempts,
              lockedUntil: shouldLock
                ? new Date(now + LOCKOUT_DURATION)
                : null,
            },
          },
          { returnDocument: "after" }
        ).lean();

        // Retry if another request changed the account
        if (!updated) continue;

        if (shouldLock) {
          return sendError(
            res, 423, "Account locked. Try again after 15 minutes."
          );
        }

        return sendError(
          res, 401, "Email or password is incorrect."
        );
      }

      // 7. Reset failed attempts after successful login
      const authenticatedUser = await User.findOneAndUpdate(
        filter,
        {
          $set: {
            failedAttempts: 0,
            lockedUntil: null,
          },
        },
        { returnDocument: "after" }
      ).lean();

      if (!authenticatedUser) continue;

      // 8. Generate authentication token
      const token = generateToken(authenticatedUser);

      // 9. Store the token in an HttpOnly cookie
      setAuthCookie(res, token);

      // 10. Return safe user information
      return sendSuccess(
        res,
        {
          user: {
            id: String(authenticatedUser._id),
            name: authenticatedUser.name,
            email: authenticatedUser.email,
            role: authenticatedUser.role,
            status: authenticatedUser.status,
            createdAt: authenticatedUser.createdAt,
          },
        },
        "Login successful",
        200
      );
    }

    return sendError(
      res, 503, "Unable to complete login. Please try again."
    );

  } catch (error) {
    return next(error);
  }
}
