import mongoose from "mongoose";
import { parseAdminUserStatusInput } from "./adminUserStatusInput.js";

export class AdminSuspensionError extends Error {}

export async function updateAdminUserStatus(userId, input) {
  const { status, suspensionReason } = parseAdminUserStatusInput(input);
  const users = mongoose.connection.collection("users");

  // Use the same ID lookup as the admin user details page.
  const options = { projection: { _id: 1 } };
  let user = await users.findOne({ id: userId }, options);

  if (!user) {
    // Users may store their ID in _id as a UUID string or as an ObjectId.
    const ids = [userId];
    if (mongoose.isObjectIdOrHexString(userId)) {
      ids.push(new mongoose.Types.ObjectId(userId));
    }
    user = await users.findOne({ id: null, _id: { $in: ids } }, options);
  }

  if (!user) return null;

  const filter = { _id: user._id };

  if (status === "suspended") {
    filter.role = { $not: /^admin$/i };
  }

  const result = await users.updateOne(filter, {
    $set: {
      status,
      suspensionReason,
      updatedAt: new Date().toISOString(),
    },
  });

  if (result.matchedCount === 0) {
    // The account may have been deleted since the lookup.
    const stillExists = await users.findOne({ _id: user._id }, options);
    if (!stillExists) return null;

    throw new AdminSuspensionError("Administrator accounts cannot be suspended.");
  }

  return { id: userId, status, suspensionReason };
}