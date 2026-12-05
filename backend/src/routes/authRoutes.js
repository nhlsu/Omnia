
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import { login } from "../controllers/loginController.js";
import { logout } from "../controllers/logoutController.js";
import { getCurrentUser } from "../controllers/currentUserController.js";
import { register } from "../controllers/registerController.js";
import { forgotPassword } from "../controllers/forgotPasswordController.js";
import { resetPassword } from "../controllers/resetPasswordController.js";

import { requireAuth } from "../middleware/requireAuth.js";
import { csrfProtection } from "../middleware/csrfProtection.js";
import { sendError } from "../utils/apiResponse.js";

// Create the authentication router
const authRoutes = Router();

// Limit repeated login requests
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (req, res) => {
    return sendError(
      res,
      429,
      "Too many login requests. Please try again later."
    );
  },
});

// Limit repeated registration requests
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (req, res) => {
    return sendError(
      res,
      429,
      "Too many registration requests. Please try again later."
    );
  },
});

// Limit repeated password recovery requests
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (req, res) => {
    return sendError(
      res,
      429,
      "Too many password reset requests. Please try again later."
    );
  },
});

// Limit repeated password reset submissions
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (req, res) => {
    return sendError(
      res,
      429,
      "Too many password reset attempts. Please try again later."
    );
  },
});

// Prevent caching of authentication responses
authRoutes.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  return next();
});

// Registration endpoint
authRoutes.post(
  "/register",
  csrfProtection,
  registrationLimiter,
  register
);

// Login endpoint
authRoutes.post(
  "/login",
  csrfProtection,
  loginLimiter,
  login
);

// Logout endpoint
authRoutes.post(
  "/logout",
  csrfProtection,
  logout
);

// Retrieve the current authenticated user
authRoutes.get(
  "/me",
  requireAuth,
  getCurrentUser
);

// Forgot-password endpoint
authRoutes.post(
  "/forgot-password",
  csrfProtection,
  forgotPasswordLimiter,
  forgotPassword
);

// Reset-password endpoint
authRoutes.post(
  "/reset-password",
  csrfProtection,
  resetPasswordLimiter,
  resetPassword
);

export default authRoutes;
