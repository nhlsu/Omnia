import mongoose from "mongoose";
import crypto from "node:crypto";

// TEMPORARY test-only copies of Raghad's User and Nadiah's Registry/Gift models,
// using the fields agreed in the team guide (sections 13 and 19) + priceHalalas and counters.
// Delete this file and import the real models once they are in main.

const uuid = { type: String, default: () => crypto.randomUUID() };

const userSchema = new mongoose.Schema(
  {
    _id: uuid,
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, enum: ["owner", "admin"], default: "owner" },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
  },
  { timestamps: true }
);

const registrySchema = new mongoose.Schema(
  {
    _id: uuid,
    ownerId: { type: String, required: true },
    name: { type: String, required: true },
    occasionTypeId: { type: String, default: null },
    date: { type: String, default: null },
    note: { type: String, default: "" },
    visibility: { type: String, enum: ["public", "linkOnly", "private"], default: "linkOnly" },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    isHidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const giftSchema = new mongoose.Schema(
  {
    _id: uuid,
    registryId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    priceHalalas: { type: Number, default: null },
    quantity: { type: Number, default: 1 },
    notes: { type: String, default: "" },
    imageUrl: { type: String, default: null },
    productUrl: { type: String, default: null },
    isGroupGift: { type: Boolean, default: false },
    reservedUnits: { type: Number, default: 0 },
    pledgedHalalas: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model("User", userSchema, "users");
export const Registry = mongoose.models.Registry || mongoose.model("Registry", registrySchema, "registries");
export const Gift = mongoose.models.Gift || mongoose.model("Gift", giftSchema, "gifts");


// TEMPORARY copy of Elham's OccasionType model (collection: occasionTypes)
const occasionTypeSchema = new mongoose.Schema(
  {
    _id: uuid,
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const OccasionType =
  mongoose.models.OccasionType || mongoose.model("OccasionType", occasionTypeSchema, "occasionTypes");