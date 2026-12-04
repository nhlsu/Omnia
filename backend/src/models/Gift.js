import mongoose from "mongoose";
import { randomUUID } from "crypto";

// Gift images: imageUrl stays null when there is no picture. The frontend
// shows the placeholder image in that case (FR-O3), not the API.

const giftSchema = new mongoose.Schema(
  {
    // String UUID ids (team agreement), not Mongo ObjectIds.
    _id: {
      type: String,
      default: () => randomUUID(),
    },

    registryId: {
      type: String,
      ref: "Registry",
      required: true,
      index: true,
    },

    // FR-O3: name 2–80 characters
    name: {
      type: String,
      trim: true,
      required: true,
      minlength: 2,
      maxlength: 80,
    },

    // Price stored in halalas (1 SAR = 100 halalas), as the team agreed.
    // null = no price. Otherwise a whole number of at least 1.
    priceHalalas: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || (Number.isInteger(v) && v >= 1),
        message: "Price must be a whole number of halalas, at least 1",
      },
    },

    // FR-O3 / FR-O5: whole number 1–20, default 1
    quantity: {
      type: Number,
      default: 1,
      min: 1,
      max: 20,
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be a whole number",
      },
    },

    // Changed only by the guest reservation and pledge code, never by the owner.
    reservedUnits: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Reserved units must be a whole number",
      },
    },
    pledgedHalalas: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Pledged halalas must be a whole number",
      },
    },

    notes: { type: String, trim: true, default: "" },     // size, colour, etc.
    imageUrl: { type: String, default: null },            // null → the frontend shows the placeholder
    productUrl: { type: String, default: null },          // purchase link (kept even if fetch failed, FR-O2)
    storeName: { type: String, default: null },
    isGroupGift: { type: Boolean, default: false },       // group gifts need a price (old validateGiftFields)
  },
  { timestamps: true }
);

giftSchema.set("toJSON", {
  transform(doc, ret) {
    // All ids are already strings, so no .toString() needed.
    ret.id = ret._id;

    // The frontend gets the price in SAR; halalas stay internal.
    ret.price = ret.priceHalalas == null ? null : ret.priceHalalas / 100;
    delete ret.priceHalalas;

    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Gift", giftSchema, "gifts");
