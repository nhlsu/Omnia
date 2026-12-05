import mongoose from "mongoose";

export async function restoreAdminRegistry(registryId) {
  const key = String(registryId);
  const mongoIds = [key];

  if (mongoose.isObjectIdOrHexString(key)) {
    mongoIds.push(new mongoose.Types.ObjectId(key));
  }

  const registries = mongoose.connection.collection("registries");
  const result = await registries.updateOne(
    {
      $or: [
        { id: key },
        { id: null, _id: { $in: mongoIds } },
      ],
    },
    {
      $set: { isHidden: false, hiddenReason: "" },
      $currentDate: { updatedAt: true },
    }
  );

  if (result.matchedCount === 0) return null;

  return { id: key, isHidden: false };
}