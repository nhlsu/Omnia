import mongoose from "mongoose";
import crypto from "node:crypto";

// A message in a group gift thread (G7). Visible to contributors of THIS gift only, never the owner.
const noteSchema = new mongoose.Schema(
  {
    // STEP 1: string UUID id
    _id: { type: String, default: () => crypto.randomUUID() },

    // STEP 2: which gift thread this note belongs to (we list notes by gift, so index it)
    giftId: { type: String, required: true, index: true },

    // STEP 3: the pledge of the guest who wrote it (proves they are a contributor)
    contributionId: { type: String, required: true },

    // STEP 4: author name, copied from their pledge on the server, not typed on the page
    authorName: { type: String, required: true, trim: true, maxlength: 60 },

    // STEP 5: the note text: required, trimmed, at most 300 characters (G7)
    text: { type: String, required: true, trim: true, maxlength: 300 },
  },
  // STEP 6: createdAt is the "time" shown next to each note
  { timestamps: true }
);

// STEP 7: model name, schema, exact collection name in Atlas
export default mongoose.model("Note", noteSchema, "notes");