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

// STEP 4: GET /api/public/registries/:registryId (W12)
export async function getPublicWishlist(req, res) {
  // the :registryId part of the URL
  const found = await findOpenRegistry(req.params.registryId);

  if (!found) {
    return wishlistUnavailable(res);
  }

  const { registry, owner } = found;

  // load the gifts and the occasion name at the same time
  const [gifts, occasion] = await Promise.all([
    model("Gift").find({ registryId: registry._id }).sort({ createdAt: 1 }).lean(),
    model("OccasionType").findById(registry.occasionTypeId).lean(),
  ]);

  // STEP 5: same shape as Phase 4 getGuestWishlist, so the W12 page barely changes.
  // No ownerId and no owner email (NFR9).
  res.json({
    success: true,
    data: {
      registry: {
        id: registry._id,
        name: registry.name,
        date: registry.date,
        note: registry.note,
        visibility: registry.visibility,
      },
      occasionName: occasion ? occasion.name : "",
      ownerName: owner.name.split(" ")[0],
      gifts: gifts.map(toPublicGift),
    },
  });
}

// STEP 6: GET /api/public/gifts/:giftId (W13). One gift, only if its wishlist is open to guests (G2)
export async function getPublicGift(req, res) {
  const gift = await model("Gift").findById(req.params.giftId).lean();

  if (!gift) {
    return res.status(404).json({ success: false, message: "Gift not found." });
  }

  // the gift's wishlist must be open, or someone could open a hidden/private gift by its link
  const found = await findOpenRegistry(gift.registryId);

  if (!found) {
    return wishlistUnavailable(res);
  }

  const { registry, owner } = found;

  // W13 needs: back link (id, name), Report button (visibility), "Note from Elham" (ownerName)
  res.json({
    success: true,
    data: {
      registry: { id: registry._id, name: registry.name, visibility: registry.visibility },
      ownerName: owner.name.split(" ")[0],
      gift: toPublicGift(gift),
    },
  });
}

// STEP 7: reserve units ATOMICALLY (NFR4). The check and the update happen in ONE database
// operation, so two guests can never take the same last unit.
// Returns the updated gift, or null if there aren't enough units (or a group gift started).
async function claimGiftUnits(giftId, units) {
  return model("Gift").findOneAndUpdate(
    // condition: this gift, no group gift pledges, AND reservedUnits + units <= quantity
    {
      _id: giftId,
      pledgedHalalas: 0,
      $expr: { $lte: [{ $add: ["$reservedUnits", units] }, "$quantity"] },
    },
    // change: add the units to the counter
    { $inc: { reservedUnits: units } },
    // return the gift AFTER the change (not before)
    { returnDocument: "after" }
  ).lean();
}

// STEP 8: give units back (failed save, or cancel G5). Never lets the counter go below 0.
async function releaseGiftUnits(giftId, units) {
  await model("Gift").updateOne(
    { _id: giftId, reservedUnits: { $gte: units } },
    { $inc: { reservedUnits: -units } }
  );
}