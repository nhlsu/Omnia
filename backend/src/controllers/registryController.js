
import mongoose from "mongoose";
import Registry from "../models/Registry.js";
import Gift from "../models/Gift.js";
import OccasionType from "../models/OccasionType.js";
import Reservation from "../models/Reservation.js";
import Contribution from "../models/Contribution.js";
import { validateRegistryInput, validateGiftInput } from "../validators/ownerValidators.js"; 
import { getGiftStatus } from "../utils/giftStatus.js";
import { deleteGiftAndRelated } from "../utils/deleteGiftAndRelated.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sendOk(res, status, data, message) {
  return res.status(status).json({ success: true, data, message });
}

function sendFail(res, status, message, errors) {
  const body = { success: false, data: null, message };
  if (errors && Object.keys(errors).length > 0) body.errors = errors;
  return res.status(status).json(body);
}

function sendInvalid(res, errors) {
  return sendFail(res, 400, "Please check the highlighted fields.", errors);
}

function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}

// Finds a registry owned by the logged-in user, or sends 404 and returns null.
async function findOwnedRegistry(req, res) {
  const { registryId } = req.params;

  const registry = UUID_PATTERN.test(registryId)
    ? await Registry.findOne({ _id: registryId, ownerId: req.user.id })
    : null;

  if (!registry) sendFail(res, 404, "Registry not found.");
  return registry;
}

// Finds a gift inside an owned registry, or sends 404 and returns null.
async function findOwnedGift(req, res) {
  const registry = await findOwnedRegistry(req, res);
  if (!registry) return null;

  const { giftId } = req.params;

  const gift = UUID_PATTERN.test(giftId)
    ? await Gift.findOne({ _id: giftId, registryId: registry._id })
    : null;

  if (!gift) sendFail(res, 404, "Gift not found.");
  return gift;
}

// True only if the occasion type exists and the admin hasn't turned it off.
async function isActiveOccasion(occasionTypeId) {
  const found = await OccasionType.exists({ _id: occasionTypeId, isActive: true });
  return found !== null;
}

// The owner never sees the name of a guest who chose to stay anonymous (G8).
function nameForOwner(entry) {
  return entry.isAnonymous ? "A guest (anonymous)" : entry.displayName;
}
// ----- Registries -----

// [W4] Home: the owner's registries, newest first, with reserved/total units for each card.
export async function listRegistries(req, res) {
  const registries = await Registry.find({ ownerId: req.user.id }).sort({ createdAt: -1 });

  const counts = await Gift.aggregate([
    { $match: { registryId: { $in: registries.map((r) => r._id) } } },
    {
      $group: {
        _id: "$registryId",
        totalUnits: { $sum: "$quantity" },
        reservedUnits: { $sum: "$reservedUnits" },
      },
    },
  ]);
  const countsById = new Map(counts.map((c) => [c._id, c]));

  sendOk(
    res,
    200,
    registries.map((registry) => ({
      ...registry.toJSON(),
      totalUnits: countsById.get(registry._id)?.totalUnits ?? 0,
      reservedUnits: countsById.get(registry._id)?.reservedUnits ?? 0,
    })),
    "Registries loaded."
  );
}

// [W5] FR-O1: create a registry. Send status "draft" to save before the occasion is picked.
export async function createRegistry(req, res) {
  const isDraft = req.body?.status !== "published";
  const { value, errors } = validateRegistryInput(req.body, { isDraft });

  if (value.occasionTypeId && !errors.occasionTypeId && !(await isActiveOccasion(value.occasionTypeId))) {
    errors.occasionTypeId = "Pick an available occasion type.";
  }

  if (hasErrors(errors)) return sendInvalid(res, errors);

  const registry = await Registry.create({ ...value, ownerId: req.user.id });
  sendOk(res, 201, registry, "Registry created.");
}

// [W8] Owner view: the registry with its gifts (owners also see drafts, private and hidden ones).
export async function getRegistry(req, res) {
  const registry = await findOwnedRegistry(req, res);
  if (!registry) return;

  const gifts = await Gift.find({ registryId: registry._id }).sort({ createdAt: 1 });

  const [reservations, contributions] = await Promise.all([
    Reservation.find({ registryId: registry._id }, "giftId displayName units isAnonymous").lean(),
    Contribution.find({ registryId: registry._id }, "giftId displayName amountHalalas isAnonymous").lean(),
  ]);

  const giftViews = gifts.map((gift) => {
    const reservedBy = reservations
      .filter((r) => r.giftId === gift._id)
      .map((r) => ({ name: nameForOwner(r), units: r.units }));

    const contributors = contributions
      .filter((c) => c.giftId === gift._id)
      .map((c) => ({ name: nameForOwner(c), amount: c.amountHalalas / 100 }));

    return {
      ...gift.toJSON(),
      ...getGiftStatus(gift),
      reservedBy,
      contributors,
      contributorCount: contributors.length,
    };
  });
  const totalUnits = gifts.reduce((sum, gift) => sum + gift.quantity, 0);
  const reservedUnits = gifts.reduce((sum, gift) => sum + gift.reservedUnits, 0);
  const percent = totalUnits === 0 ? 0 : Math.round((reservedUnits / totalUnits) * 100);

  // Drafts may not have an occasion yet, so fall back to "".
  const occasion = registry.occasionTypeId
    ? await OccasionType.findById(registry.occasionTypeId).lean()
    : null;
  const occasionName = occasion ? occasion.name : "";

  sendOk(
    res,
    200,
    { registry, occasionName, gifts: giftViews, totalUnits, reservedUnits, percent },
    "Registry loaded."
  );
}

// [W5][W10] FR-O1 / FR-O7: edit details, change visibility, or publish a draft.
export async function updateRegistry(req, res) {
  const registry = await findOwnedRegistry(req, res);
  if (!registry) return;

  const nextStatus = req.body?.status ?? registry.status;
  const { value, errors } = validateRegistryInput(req.body, {
    isUpdate: true,
    isDraft: nextStatus !== "published",
  });

  // The validator can't see the stored registry: publishing needs an occasion,
  // whether it was sent now or saved earlier.
  const occasionTypeId = "occasionTypeId" in value ? value.occasionTypeId : registry.occasionTypeId;
  if ((value.status ?? registry.status) === "published" && !occasionTypeId && !errors.occasionTypeId) {
    errors.occasionTypeId = "Pick an occasion type before publishing.";
  }

  // Only check when the occasion is being changed, so older wishlists keep working
  // if the admin later turns their occasion off.
  if (
    "occasionTypeId" in value &&
    value.occasionTypeId !== null &&
    !errors.occasionTypeId &&
    !(await isActiveOccasion(value.occasionTypeId))
  ) {
    errors.occasionTypeId = "Pick an available occasion type.";
  }

  if (hasErrors(errors)) return sendInvalid(res, errors);

  registry.set(value);
  await registry.save();
  sendOk(res, 200, registry, "Registry updated.");
}

// [W11] FR-O6: the share link uses the registry id. Only published registries can be shared.
export async function getShareLink(req, res) {
  const registry = await findOwnedRegistry(req, res);
  if (!registry) return;

  if (registry.status !== "published") {
    return sendFail(res, 409, "Publish your wishlist before sharing it.");
  }

  const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  sendOk(res, 200, { link: `${clientOrigin}/wishlist/${registry._id}` }, "Share link ready.");
}

// ----- Gifts -----

// [W6][W7][W7b] FR-O3: add a gift (from a fetched link or by hand).
export async function addGift(req, res) {
  const registry = await findOwnedRegistry(req, res);
  if (!registry) return;

  const { value, errors } = validateGiftInput(req.body);
  if (hasErrors(errors)) return sendInvalid(res, errors);

  const gift = await Gift.create({ ...value, registryId: registry._id });
  sendOk(res, 201, gift, "Gift added.");
}

// [W9] FR-O4 / FR-O5: edit a gift. Reservation counters are never changed here.
export async function updateGift(req, res) {
  const gift = await findOwnedGift(req, res);
  if (!gift) return;

  const { value, errors } = validateGiftInput(req.body, { isUpdate: true });

  // Checks against the stored gift, which the validator can't see.
  const priceHalalas = "priceHalalas" in value ? value.priceHalalas : gift.priceHalalas;
  const isGroupGift = "isGroupGift" in value ? value.isGroupGift : gift.isGroupGift;
  const quantity = value.quantity ?? gift.quantity;

  if (isGroupGift && priceHalalas === null && !errors.price) {
    errors.price = "Group gifts need a price.";
  }

  if (hasErrors(errors)) return sendInvalid(res, errors);

  // The input is valid but clashes with what guests have already done: 409.
  const conflicts = {};
  if (quantity < gift.reservedUnits) {
    conflicts.quantity = `Quantity can't be lower than the ${gift.reservedUnits} already reserved.`;
  }
  if (isGroupGift && priceHalalas !== null && priceHalalas < gift.pledgedHalalas) {
    conflicts.price = "Price can't be lower than what guests have already pledged.";
  }
  if (gift.isGroupGift && isGroupGift === false && gift.pledgedHalalas > 0) {
    conflicts.isGroupGift = "Guests have already pledged to this group gift.";
  }

  if (hasErrors(conflicts)) {
    return sendFail(res, 409, "This change conflicts with guests' reservations or pledges.", conflicts);
  }

  // Re-check the counters inside the write, so a reservation or pledge made after the read can't be undercut.
  const filter = { _id: gift._id, reservedUnits: { $lte: quantity } };
  if (isGroupGift && priceHalalas !== null) {
    filter.pledgedHalalas = { $lte: priceHalalas };
  }
  if (isGroupGift === false) {
    filter.pledgedHalalas = 0;
  }

  const updated = await Gift.findOneAndUpdate(
    filter,
    { $set: value },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    return sendFail(res, 409, "A guest just reserved or pledged to this gift. Refresh and try again.");
  }

  sendOk(res, 200, updated, "Gift updated.");
}

// [W9b] FR-O4: remove a gift.
export async function deleteGift(req, res) {
  const gift = await findOwnedGift(req, res);
  if (!gift) return;

  await deleteGiftAndRelated(gift._id);
  sendOk(res, 200, null, "Gift removed.");
}

// Schema validation that slipped past the validators answers 400, not 500.
export function handleValidationError(error, req, res, next) {
  if (!(error instanceof mongoose.Error.ValidationError)) return next(error);

  const errors = Object.fromEntries(
    Object.entries(error.errors).map(([field, err]) => [field, err.message])
  );
  sendInvalid(res, errors);
}