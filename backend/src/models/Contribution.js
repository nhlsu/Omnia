import mongoose from "mongoose";
import crypto from "node:crypto";

// One guest's pledge to a group gift (G6, G8). Omnia records pledges only, no payments.
const contributionSchema = new mongoose.Schema(
  {
    // STEP 1: string UUID id (same as Reservation)
    _id: { type: String, default: () => crypto.randomUUID() },

    // STEP 2: which gift and which wishlist
    giftId: { type: String, required: true, index: true },
    registryId: { type: String, required: true, index: true },

    // STEP 3: the name other contributors see (the owner sees "A guest" if anonymous)
    displayName: { type: String, required: true, trim: true, maxlength: 60 },

    // STEP 4: the amount in HALALAS (SAR 75.50 -> 7550), so it is always a whole number
    amountHalalas: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Amount must be in whole halalas." },
    },

    // STEP 5: "Hide my name from the owner" (G8)
    isAnonymous: { type: Boolean, default: false },

    // STEP 6: hash of the secret token that proves "I pledged to this gift" (for notes, G7).
    // select: false -> never returned by queries unless we ask for it on purpose
    tokenHash: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

// STEP 7: model name, schema, exact collection name in Atlas
export default mongoose.model("Contribution", contributionSchema, "contributions");