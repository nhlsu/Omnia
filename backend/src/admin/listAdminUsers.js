import mongoose from "mongoose";
import { parseAdminUserListQuery } from "./adminUserListQuery.js";
import { toAdminUserListItem } from "./adminUserListItem.js";

export async function listAdminUsers(query = {}) {
  const { search, page, limit } = parseAdminUserListQuery(query);
  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw new Error("page is too large");
  }

  // Search for the exact text the admin typed, ignoring letter case.
  const text = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = search
    ? { $or: [
        { name: { $regex: text, $options: "i" } },
        { email: { $regex: text, $options: "i" } },
      ] }
    : {};

  const users = mongoose.connection.collection("users");
  const registries = mongoose.connection.collection("registries");

  const rows = await users.find(filter, {
    projection: { id: 1, name: 1, email: 1, status: 1 },
  }).sort({ name: 1, _id: 1 }).skip(skip).limit(limit).toArray();

  // Count wishlists for the users on this page.
  const ownerIds = rows.map((user) => user.id ?? user._id);
  const counts = await registries.aggregate([
    { $match: { ownerId: { $in: ownerIds } } },
    { $group: { _id: "$ownerId", count: { $sum: 1 } } },
  ]).toArray();

  const countsByOwner = new Map(counts.map((row) => [String(row._id), row.count]));

  return rows.map((user) => {
    const id = String(user.id ?? user._id);
    return toAdminUserListItem(user, countsByOwner.get(id) ?? 0);
  });
}