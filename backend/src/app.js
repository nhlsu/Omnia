
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";

import authRoutes from "./routes/authRoutes.js";
import registryRoutes from "./routes/registryRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import guestRoutes from "./routes/guestRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import occasionTypeRoutes from "./routes/occasionTypeRoutes.js";

import { requireAuth } from "./middleware/requireAuth.js";
import { requireOwner } from "./middleware/requireOwner.js";
import { csrfProtection } from "./middleware/csrfProtection.js";

import { sendError } from "./utils/apiResponse.js";

// Locate the frontend production build
const frontendDist = fileURLToPath(
  new URL("../../dist/", import.meta.url)
);

// Create and configure the Express application
export function createApp() {
  const app = express();

  // Configure trusted proxies
  const trustProxyHops = Number(
    process.env.TRUST_PROXY_HOPS ?? "0"
  );

  if (
    !Number.isSafeInteger(trustProxyHops) ||
    trustProxyHops < 0
  ) {
    throw new Error(
      "Invalid TRUST_PROXY_HOPS configuration."
    );
  }

  app.set("trust proxy", trustProxyHops);

  // Allow requests from the React frontend
  app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }));

  // Parse incoming JSON requests
  app.use(express.json({ limit: "100kb" }));

  // Parse incoming authentication cookies
  app.use(cookieParser());

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    const connected =
      mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
      server: "running",
      database: connected ? "connected" : "disconnected",
    });
  });

  // Authentication API routes
  app.use("/api/auth", authRoutes);

  // Registry Owner API routes
  app.use("/api/registries", requireAuth, requireOwner, csrfProtection, registryRoutes);

  app.use("/api/products", requireAuth, requireOwner, csrfProtection, productRoutes);

  app.use("/api/occasion-types", requireAuth, occasionTypeRoutes);

  // Guest API routes
  app.use("/api/public", guestRoutes);

  // Administrator API routes
  app.use("/api/admin", requireAuth, csrfProtection, adminRoutes);

  app.use("/api/occasion-types", occasionTypeRoutes);

  // Handle unknown API routes
  app.use("/api", (req, res) => {
    res.set("Cache-Control", "no-store");

    return sendError(
      res,
      404,
      "Route not found"
    );
  });

  // Serve the React frontend in production
  if (process.env.NODE_ENV === "production") {
    app.use(express.static(frontendDist));

    // Support React Router and direct page navigation
    app.get("/{*splat}", (req, res, next) => {
      if (
        !req.accepts("html") ||
        path.extname(req.path)
      ) {
        return next();
      }

      res.set("Cache-Control", "no-cache");

      return res.sendFile(
        path.join(frontendDist, "index.html")
      );
    });
  }

  // Handle unknown routes
  app.use((req, res) => {
    res.set("Cache-Control", "no-store");

    return sendError(
      res,
      404,
      "Route not found"
    );
  });

  // Centralized error handling
  app.use((error, req, res, next) => {

    // Delegate errors when the response has already started
    if (res.headersSent) {
      return next(error);
    }

    // Prevent caching of error responses
    res.set("Cache-Control", "no-store");

    // Handle malformed JSON
    if (error.type === "entity.parse.failed") {
      return sendError(
        res,
        400,
        "Invalid JSON"
      );
    }

    // Handle oversized request bodies
    if (error.type === "entity.too.large") {
      return sendError(
        res,
        413,
        "Request body too large"
      );
    }

    // Handle unsupported encodings and character sets
    if (
      error.type === "encoding.unsupported" ||
      error.type === "charset.unsupported"
    ) {
      return sendError(
        res,
        415,
        "Unsupported request format"
      );
    }

    // Handle incomplete or malformed request bodies
    if (
      error.type === "request.aborted" ||
      error.type === "request.size.invalid"
    ) {
      return sendError(
        res,
        400,
        "Invalid request body"
      );
    }

    // Log unexpected errors without exposing sensitive data
    console.error("Unexpected server error.");

    // Return a generic response to the client
    return sendError(
      res,
      500,
      "Server error"
    );
  });

  return app;
}
