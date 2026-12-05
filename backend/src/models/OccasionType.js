import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

const occasionTypeSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 30,
    },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

occasionTypeSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

export default mongoose.model("OccasionType", occasionTypeSchema, "occasionTypes");