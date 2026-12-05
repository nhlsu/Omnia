
import { User } from "../models/User.js";

import {
  validateRegistrationInput,
} from "../utils/authValidation.js";

import { hashPassword } from "../utils/password.js";
import { generateToken } from "../utils/jwt.js";
import { setAuthCookie } from "../utils/authCookie.js";

import {
  sendSuccess,
  sendError,
} from "../utils/apiResponse.js";

// Return a field-specific duplicate email error
function sendDuplicateEmailError(res) {
  return sendError(
    res,
    409,
    "Email already registered.",
    {
      email: "An account with this email already exists.",
    }
  );
}

// Register a new owner account
export async function register(req, res, next) {
  try {
    // 1. Validate submitted registration information
    const { data, errors } =
      validateRegistrationInput(req.body);

    if (!data) {
      return sendError(
        res,
        400,
        "Validation failed",
        errors
      );
    }

    const { name, email, password } = data;

    // 2. Check whether the email is already registered
    const existingUser = await User.exists({
      email,
    });

    if (existingUser) {
      return sendDuplicateEmailError(res);
    }

    // 3. Hash the submitted password
    const passwordHash =
      await hashPassword(password);

    // 4. Create the new owner account
    const user = await User.create({
      name,
      email,
      passwordHash,

      role: "owner",
      status: "active",
    });

    // 5. Generate a signed authentication token
    const token = generateToken(user);

    // 6. Automatically authenticate the new owner
    setAuthCookie(res, token);

    // 7. Return safe account information
    return sendSuccess(
      res,
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          createdAt: user.createdAt,
        },
      },
      "Registration successful",
      201
    );

  } catch (error) {
    // Handle concurrent registrations using the same email
    if (
      error.code === 11000 &&
      (
        error.keyPattern?.email ||
        Object.hasOwn(error.keyValue ?? {}, "email")
      )
    ) {
      return sendDuplicateEmailError(res);
    }

    return next(error);
  }
}
