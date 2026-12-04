import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// A real MongoDB that runs in memory only while tests run. It never touches Atlas.
let memoryServer;

// STEP 1: start the in-memory database and connect Mongoose to it
export async function startTestDatabase() {
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri());

  // build the indexes (like "unique" on Reservation.code) before any test runs
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

// STEP 2: empty every collection, so each test starts clean
export async function clearTestDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

// STEP 3: disconnect and stop the in-memory database
export async function stopTestDatabase() {
  await mongoose.disconnect();
  await memoryServer.stop();
}