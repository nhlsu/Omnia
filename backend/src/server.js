import dotenv from "dotenv";
import mongoose from "mongoose";
import dns from "node:dns";
import { createApp } from "./app.js";

// Load environment variables
dotenv.config({
  path: new URL("../.env", import.meta.url),
  quiet: true,
});

// Preserve the existing DNS configuration
dns.setServers(["8.8.8.8", "1.1.1.1"]);

// Create the Express application
const app = createApp();

// Read the server port
const port = Number(process.env.PORT || 5000);

// Connect to MongoDB and start the server
async function startServer() {
  try {
    // Check that the MongoDB URI exists
    if (!process.env.MONGODB_URI) {
      console.log("MONGODB_URI is missing in backend/.env");
      process.exitCode = 1;
      return;
    }

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB connected successfully");

    // Start listening for HTTP requests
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