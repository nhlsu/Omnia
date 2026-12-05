import mongoose from "mongoose";
import crypto from "node:crypto";

// One guest's reservation of one gift (G4, G5, G8).
const reservationSchema = new mongoose.Schema(
  {
    // STEP 1: string UUID ids, same as the prototype (team agreement)
    _id: { type: String, default: () => crypto.randomUUID() },

    // STEP 2: which gift and which wishlist this reservation belongs to
    giftId: { type: String, required: true, index: true },
    registryId: { type: String, required: true, index: true },

    // STEP 3: guest details. The email is NEVER sent to the owner or other guests (NFR9)
    displayName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, trim: true, lowercase: true },

    // STEP 4: number of units: a whole number, at least 1
    units: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Units must be a whole number." },
    },

    // STEP 5: "Hide my name from the owner" (G8)
    isAnonymous: { type: Boolean, default: false },

    // STEP 6: the 6-character reservation code. No two reservations share one
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      minlength: 6,
      maxlength: 6,
    },
  },
  // STEP 7: Mongoose adds createdAt and updatedAt automatically (stored in UTC)
  { timestamps: true }
);

// STEP 8: model name, schema, and the exact collection name in Atlas
export default mongoose.model("Reservation", reservationSchema, "reservations");