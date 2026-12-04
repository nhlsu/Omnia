
import dotenv from "dotenv";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";

import { User } from "../src/models/User.js";
import { hashPassword } from "../src/utils/password.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Create a secure administrator account
export async function seedAdminAccount({
  name,
  email,
  password,
}) {
  const normalizedName =
    typeof name === "string" ? name.trim() : "";

  const normalizedEmail =
    typeof email === "string"
      ? email.trim().toLowerCase()
      : "";

  // Validate administrator credentials
  if (!normalizedName) {
    throw new Error("Administrator name is required.");
  }

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    throw new Error("A valid administrator email is required.");
  }

  if (
    typeof password !== "string" ||
    password.length < 12 ||
    !/[a-zA-Z]/.test(password) ||
    !/[0-9]/.test(password) ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new Error(
      "Administrator password does not meet security requirements."
    );
  }

  // Check whether the account already exists
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    // Never promote an existing owner account
    if (existingUser.role !== "admin") {
      throw new Error(
        "Email already belongs to a non-admin account."
      );
    }

    if (existingUser.status !== "active") {
      throw new Error(
        "Existing administrator account is not active."
      );
    }

    return {
      created: false,
      id: String(existingUser._id),
    };
  }

  // Hash the administrator password
  const passwordHash = await hashPassword(password);

  // Create the administrator account
  const admin = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    passwordHash,
    role: "admin",
    status: "active",
  });

  return {
    created: true,
    id: String(admin._id),
  };
}

// Run the script directly from the terminal
async function main() {
  dotenv.config({
    path: new URL("../.env", import.meta.url),
    quiet: true,
  });

  try {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      throw new Error("MONGODB_URI is required.");
    }

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    await User.init();

    const result = await seedAdminAccount({
      name: process.env.ADMIN_NAME,
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });

    console.log(
      result.created
        ? "Administrator account created successfully."
        : "Administrator account already exists. No changes made."
    );

  } catch (error) {
    console.error(
      "Administrator seeding failed:",
      error.name
    );

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
}

// Only execute main when running this file directly
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
