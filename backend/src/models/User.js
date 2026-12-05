
import mongoose from "mongoose";
import crypto from "node:crypto";

// Define the user schema
const userSchema = new mongoose.Schema(
  {
    // Generate a unique UUID for each user
    _id: {
      type: String,
      default: () => crypto.randomUUID(),
    },

    // User's full name
    name: {
      type: String,
      required: true,
      trim: true,
    },

    // Unique and normalized email address
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },

    // Store the hashed password
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    // User's role in the system
    role: {
      type: String,
      enum: ["owner", "admin"],
      default: "owner",
    },

    // Account status
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },

    // Reason for account suspension
    suspensionReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },

    // Version used to invalidate authentication tokens
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Track unsuccessful login attempts
    failedAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Track when a locked account becomes accessible
    lockedUntil: {
      type: Date,
      default: null,
    },

    // Store the hashed password reset token
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    // Track when the password reset token expires
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    // Automatically generate createdAt and updatedAt
    timestamps: true,
  }
);

// Create and export the User model
export const User =
  mongoose.models.User ||
  mongoose.model("User", userSchema, "users");
