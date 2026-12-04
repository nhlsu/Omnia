import mongoose from "mongoose";
import { toAdminUserDetails } from "./adminUserDetails.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";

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

  if (!user && mongoose.isObjectIdOrHexString(userId)) {
    user = await users.findOne(
      { _id: new mongoose.Types.ObjectId(userId), id: null },
      { projection }
    );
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