import mongoose from "mongoose";
import { toAdminUserDetails } from "./adminUserDetails.js";


export async function getAdminUserDetails(userId) {
  const users = mongoose.connection.collection("users");
  const registries = mongoose.connection.collection("registries");
  const gifts = mongoose.connection.collection("gifts");

  const projection = {
    id: 1,
    name: 1,
    email: 1,
    status: 1,
    role: 1,
    createdAt: 1,
    joinedAt: 1,
    suspensionReason: 1,
  };

  let user = await users.findOne({ id: userId }, { projection });

  if (!user) {
    // Users may store their ID in _id as a UUID string or as an ObjectId.
    const ids = [userId];
    if (mongoose.isObjectIdOrHexString(userId)) {
      ids.push(new mongoose.Types.ObjectId(userId));
    }
    user = await users.findOne({ id: null, _id: { $in: ids } }, { projection });
  }

  if (!user) return null;

  // Find the wishlists that belong to this user.
  const ownerId = user.id ?? user._id;
  const wishlists = await registries
    .find({ ownerId }, { projection: { id: 1 } })
    .toArray();

  // Count gift records across this user's wishlists.
  const registryIds = wishlists.map((wishlist) => wishlist.id ?? wishlist._id);
  const giftCount = await gifts.countDocuments({
    registryId: { $in: registryIds },
  });

  return toAdminUserDetails(user, wishlists.length, giftCount);
}