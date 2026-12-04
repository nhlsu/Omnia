
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/authRoutes.js";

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
    throw new Error("Invalid TRUST_PROXY_HOPS configuration.");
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
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
      server: "running",
      database: connected ? "connected" : "disconnected",
    });
  });

  // Authentication API routes
  app.use("/api/auth", authRoutes);

  // Future API routes will be registered here

  // Handle unknown routes
  app.use((req, res) => {
    res.status(404).json({
      message: "Route not found",
    });
  });

  // Handle request errors
  app.use((error, req, res, next) => {
    const invalidJson = error.type === "entity.parse.failed";

    res.status(invalidJson ? 400 : 500).json({
      message: invalidJson ? "Invalid JSON" : "Server error",
    });
  });

  return app;
}
