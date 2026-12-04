import express from "express";
import cors from "cors";
import guestRoutes from "../src/routes/guestRoutes.js";
import { User, Registry, Gift, OccasionType } from "./helpers/sharedModels.js";
import { startTestDatabase } from "./helpers/testDatabase.js";

// TEMPORARY dev server for the guest pages, until Nadiah's and Raghad's models are in main.
// In-memory data only (NOT Atlas). Data resets every time it starts. Delete this file later.

// STEP 1: start the in-memory database (same one the tests use)
await startTestDatabase();

// STEP 2: demo data. Fixed ids so the link is always /wishlist/demo-wishlist
const owner = await User.create({ name: "Elham Moafa", email: "elham@demo.test" });
const occasion = await OccasionType.create({ name: "Birthday" });

await Registry.create({
  _id: "demo-wishlist",
  ownerId: owner._id,
  name: "Elham's birthday",
  occasionTypeId: occasion._id,
  date: "2026-12-20",
  note: "Thank you for celebrating with me!",
  status: "published",
  visibility: "public",   // public, so the Report button shows too
});

// a normal gift (3 units), a group gift (SAR 600), and a fully reserved gift
await Gift.create([
  { _id: "demo-mug", registryId: "demo-wishlist", name: "Coffee mug", priceHalalas: 4500, quantity: 3, notes: "White or beige, please." },
  { _id: "demo-headphones", registryId: "demo-wishlist", name: "Wireless headphones", priceHalalas: 60000, isGroupGift: true },
  { _id: "demo-candle", registryId: "demo-wishlist", name: "Scented candle", priceHalalas: 8000, reservedUnits: 1 },
]);

// STEP 3: the app. CORS lets the Vite page (any localhost port) call this server
const app = express();
app.use(cors({ origin: /^http:\/\/localhost:\d+$/ }));
app.use(express.json());
app.use("/api/public", guestRoutes);

// STEP 4: same port as guestApi.js. Stop the real server first (both use 5000)
app.listen(5000, () => {
  console.log("Guest dev server: http://localhost:5000 (in-memory data, NOT Atlas)");
  console.log("Open: http://localhost:5173/wishlist/demo-wishlist");
});