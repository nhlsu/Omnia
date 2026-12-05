import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

const supportedStoreSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    name: { type: String, required: true, trim: true },
    domain: { type: String, required: true },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

supportedStoreSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

supportedStoreSchema.index({ domain: 1 }, { unique: true });

export default mongoose.model(
  "SupportedStore",
  supportedStoreSchema,
  "supportedStores"
);
