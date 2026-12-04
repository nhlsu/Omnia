import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import dns from "node:dns";
import registryRoutes from "./routes/registryRoutes.js";
import productRoutes from "./routes/productRoutes.js";

dotenv.config({
  path: new URL("../.env", import.meta.url),
  quiet: true,
});

// DNS settings that worked in your connection test.
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const app = express();
const port = Number(process.env.PORT || 5000);

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  credentials: true,
}));

app.use(express.json({ limit: "100kb" }));

// Check that the server and database are connected.
app.get("/api/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;

  res.status(connected ? 200 : 503).json({
    server: "running",
    database: connected ? "connected" : "disconnected",
  });
});

// Registry Owner API (fakeOwner is applied inside registryRoutes until real login is merged).
app.use("/api/registries", registryRoutes);

// Product link preview for the add-gift form (FR-O2).
app.use("/api/products", productRoutes);

// Unknown routes.
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Request errors.
app.use((error, req, res, next) => {
  const invalidJson = error.type === "entity.parse.failed";

  res.status(invalidJson ? 400 : 500).json({
    message: invalidJson ? "Invalid JSON" : "Server error",
  });
});

async function startServer() {
  try {
    if (!process.env.MONGODB_URI) {
      console.log("MONGODB_URI is missing in backend/.env");
      process.exitCode = 1;
      return;
    }

    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB connected successfully");

    app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}`);
    });
  } catch (error) {
    console.log("Server startup failed");
    console.log("Error type:", error.name);
    console.log("Error code:", error.code ?? error.cause?.code ?? "none");

    await mongoose.disconnect();
    process.exitCode = 1;
  }
}

startServer(); 