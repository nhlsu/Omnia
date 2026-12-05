// FR-O1 create, FR-O6 share, FR-O7 visibility, FR-D5 hide/restore.
// FR-O6: the share link uses the registry _id (a UUID is unique), e.g. /wishlist/:registryId.

import mongoose from "mongoose";
import { randomUUID } from "crypto";

export const VISIBILITY = ["public", "linkOnly", "private"];
export const REGISTRY_STATUS = ["draft", "published"];

const registrySchema = new mongoose.Schema(
  {
    // String UUID ids (team agreement), not Mongo ObjectIds.
    _id: {
      type: String,
      default: () => randomUUID(),
    },

    // Who owns it. Always taken from the logged-in user, NEVER from req.body.
    ownerId: {
      type: String,
      ref: "User",
      required: true,
      index: true,
    },

    // FR-O1: name 3–60 characters
    name: {
      type: String,
      trim: true,
      required: true,
      minlength: 3,
      maxlength: 60,
    },

    // FR-O1: must point to an ACTIVE occasion type (checked in the validator, not here)
    occasionTypeId: {
      type: String,
      ref: "OccasionType",
      // Not required: a draft can be saved before the occasion is picked
      // (saveRegistryDraft). The validator requires it when publishing.
      default: null,
    },

    // Occasion date as "YYYY-MM-DD" (team agreement), optional, not in the past
    date: {
      type: String,
      default: null,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    // FR-O1: optional note for guests, max 200 characters
    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200,
    },

    // FR-O7. Default is linkOnly (FR-O1)
    visibility: {
      type: String,
      enum: VISIBILITY,
      default: "linkOnly",
    },

    // FR-O1: leaving the wizard keeps it as a draft
    status: {
      type: String,
      enum: REGISTRY_STATUS,
      default: "draft",
    },

    // FR-D5 — set ONLY by admin routes. The owner can never change these.
    isHidden: { type: Boolean, default: false },
    hiddenReason: { type: String, default: "" },
  },
  {
    timestamps: true, // createdAt / updatedAt in UTC (team agreement)
  }
);

// Team agreement: API responses expose `id` (string), not `_id`, and no `__v`.
registrySchema.set("toJSON", {
  transform(doc, ret) {
    // All ids are already strings, so no .toString() needed.
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Registry", registrySchema, "registries");