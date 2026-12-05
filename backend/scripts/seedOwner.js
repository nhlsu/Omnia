// Demo data for the owner section: one published wishlist with a few gifts.
// Run: npm --prefix backend run seed:owner
// Safe to run again: fixed ids + upsert, so nothing is duplicated and nothing else is deleted.

import dns from "dns";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Registry from "../src/models/Registry.js";
import Gift from "../src/models/Gift.js";

dotenv.config({ path: new URL("../.env", import.meta.url), quiet: true });
dns.setServers(["8.8.8.8", "1.1.1.1"]);

// The owner of the demo wishlist.
const ownerId = process.env.DEMO_OWNER_ID || process.env.FAKE_OWNER_ID;

// Fixed ids so re-running updates the same records.
const REGISTRY_ID = "aaaaaaaa-0000-4000-8000-000000000001";

// The demo wishlist.
// occasionTypeId is null for now; an active occasion id can be set after the merge.
const registry = {
  _id: REGISTRY_ID,
  ownerId,
  name: "Sara's Graduation",
  occasionTypeId: null,
  date: "2027-06-15",
  note: "Thank you for celebrating with me!",
  visibility: "linkOnly",
  status: "published",
};

// Demo gifts. Prices are whole halalas (19900 = SAR 199).
const gifts = [
  {
    _id: "aaaaaaaa-0000-4000-8000-000000000011",
    registryId: REGISTRY_ID,
    name: "Wireless Headphones",
    priceHalalas: 59900,
    quantity: 1,
    isGroupGift: false,
  },
  {
    _id: "aaaaaaaa-0000-4000-8000-000000000012",
    registryId: REGISTRY_ID,
    name: "Leather Notebook",
    priceHalalas: 8500,
    quantity: 2,
    isGroupGift: false,
  },
  {
    _id: "aaaaaaaa-0000-4000-8000-000000000013",
    registryId: REGISTRY_ID,
    name: "Coffee Mug Set",
    priceHalalas: 12000,
    quantity: 1,
    isGroupGift: false,
  },
  {
    _id: "aaaaaaaa-0000-4000-8000-000000000014",
    registryId: REGISTRY_ID,
    name: "Laptop",
    priceHalalas: 399900,
    quantity: 1,
    isGroupGift: true,
  },
];

// Insert the doc if missing, otherwise update it in place.
// runValidators keeps the seed data inside the schema rules.
function upsert(Model, { _id, ...fields }) {
  return Model.updateOne({ _id }, { $set: fields }, { upsert: true, runValidators: true });
}

async function seed() {
  if (!ownerId) {
    console.log("Set DEMO_OWNER_ID (or FAKE_OWNER_ID) in backend/.env to the owner's user id.");
    process.exitCode = 1;
    return;
  }

  if (!process.env.MONGODB_URI) {
    console.log("Set MONGODB_URI in backend/.env.");
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(process.env.MONGODB_URI);

  // Never deleteMany: the database is shared with the team.
  await upsert(Registry, registry);
  for (const gift of gifts) {
    await upsert(Gift, gift);
  }

  console.log(`Seeded 1 wishlist and ${gifts.length} gifts for owner ${ownerId}.`);
  console.log(`Wishlist id: ${REGISTRY_ID}`);
}

seed()
  .catch((error) => {
    console.log("Seeding failed:", error.name, error.code ?? "");
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
