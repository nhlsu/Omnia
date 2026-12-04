import mongoose from "mongoose";

// Gift images: imageUrl stays null when there is no picture. The frontend
// shows the placeholder image in that case (FR-O3), not the API.

const giftSchema = new mongoose.Schema(
  {
    registryId: {
      type: mongoose.Schema.Types.ObjectId,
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

    price: {
      type: Number,
      default: null,
      validate: {
        // null = no price. Otherwise must be > 0 with at most 2 decimals.
        validator: (v) =>
          v === null || (v > 0 && Math.abs(Math.round(v * 100) - v * 100) < 1e-9),
        message: "Price must be a positive amount with at most 2 decimals",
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
    ret.id = ret._id.toString();
    if (ret.registryId) ret.registryId = ret.registryId.toString();

    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Gift", giftSchema, "gifts");