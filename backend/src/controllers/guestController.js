import mongoose from "mongoose";
import { getGiftStatus } from "../utils/giftStatus.js";
import { halalasToSar } from "../utils/guestHelpers.js";

// Registry, Gift, User and OccasionType belong to teammates. We look them up BY NAME when a
// request comes in, so this works with their real models and with our temporary test models.
function model(name) {
  return mongoose.model(name);
}

// STEP 1: find a wishlist guests are allowed to open (G1). Returns null if they can't.
async function findOpenRegistry(registryId) {
  const registry = await model("Registry").findById(registryId).lean();

  // not found, private, draft, or hidden by an admin -> not available
  if (
    !registry ||
    registry.visibility === "private" ||
    registry.status === "draft" ||
    registry.isHidden
  ) {
    return null;
  }

  // the owner must exist and not be suspended (FR-D3 hides their wishlists)
  const owner = await model("User").findById(registry.ownerId).lean();

  if (!owner || owner.status === "suspended") {
    return null;
  }

  return { registry, owner };
}

// STEP 2: only the fields a guest may see, price in SAR, plus the status numbers (G2, G3)
function toPublicGift(gift) {
  return {
    id: gift._id,
    name: gift.name,
    price: gift.priceHalalas ? halalasToSar(gift.priceHalalas) : null,
    notes: gift.notes,
    imageUrl: gift.imageUrl,
    productUrl: gift.productUrl,
    isGroupGift: gift.isGroupGift,
    ...getGiftStatus(gift),
  };
}

// STEP 3: same answer for every "can't open" case, so nothing is revealed (G1: no details)
function wishlistUnavailable(res) {
  return res.status(404).json({ success: false, message: "This wishlist isn't available." });
}