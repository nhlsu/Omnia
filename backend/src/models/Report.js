import mongoose from "mongoose";
import crypto from "node:crypto";

// A guest's report about a PUBLIC wishlist or one of its gifts (report flow -> admin FR-D4).
const reportSchema = new mongoose.Schema(
  {
    // STEP 1: string UUID id
    _id: { type: String, default: () => crypto.randomUUID() },

    // STEP 2: what was reported. giftId is empty when the whole wishlist is reported
    registryId: { type: String, required: true, index: true },
    giftId: { type: String, default: null },

    // STEP 3: report type, only these two values are allowed
    type: { type: String, required: true, enum: ["registry", "gift"] },

    // STEP 4: the reason must be one of the three options in W19
    reason: {
      type: String,
      required: true,
      enum: ["inappropriate", "spam", "other"],
    },

    // STEP 5: optional details, at most 300 characters
    details: { type: String, trim: true, maxlength: 300, default: "" },

    // STEP 6: every new report starts as open. Admin closes it as resolved or dismissed
    status: {
      type: String,
      enum: ["open", "resolved", "dismissed"],
      default: "open",
      index: true,
    },

    // STEP 7 (Elham's admin decision fields, matching her Phase 4 updateReportStatus)
    action: { type: String, enum: ["none", "hide", "remove"], default: "none" },
    decisionNote: { type: String, trim: true, maxlength: 200, default: "" },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// STEP 8: model name, schema, exact collection name in Atlas
export default mongoose.model("Report", reportSchema, "reports");