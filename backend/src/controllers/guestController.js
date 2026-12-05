import { getGiftStatus } from "../utils/giftStatus.js";
import { halalasToSar, generateReservationCode, createSecretToken, hashToken } from "../utils/guestHelpers.js";
import { validateReservationInput, validateContributionInput, validateNoteInput, validateReportInput } from "../validators/guestValidators.js";
import Reservation from "../models/Reservation.js";
import Contribution from "../models/Contribution.js";
import Note from "../models/Note.js";
import Report from "../models/Report.js";
import Registry from "../models/Registry.js";
import Gift from "../models/Gift.js";
import { User } from "../models/User.js";
import OccasionType from "../models/OccasionType.js";
import { sendReservationEmail } from "../utils/guestEmails.js";

// STEP 1: find a wishlist guests are allowed to open (G1). Returns null if they can't.
async function findOpenRegistry(registryId) {
  const registry = await Registry.findById(registryId).lean();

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
  const owner = await User.findById(registry.ownerId).lean();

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
    Gift.find({ registryId: registry._id }).sort({ createdAt: 1 }).lean(),
    OccasionType.findById(registry.occasionTypeId).lean(),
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
  const gift = await Gift.findById(req.params.giftId).lean();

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
  return Gift.findOneAndUpdate(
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
  await Gift.updateOne(
    { _id: giftId, reservedUnits: { $gte: units } },
    { $inc: { reservedUnits: -units } }
  );
}

// STEP 9: save the reservation with a new code. The "unique" index on code protects us:
// if a code is already taken (error 11000), make a new one and try again (max 5 tries).
async function saveReservationWithCode(details) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await Reservation.create({ ...details, code: generateReservationCode() });
    } catch (error) {
      // keyPattern tells us WHICH unique field was repeated
      const codeTaken = error.code === 11000 && error.keyPattern?.code;

      if (!codeTaken) {
        throw error;   // any other problem is a real error
      }
    }
  }

  throw new Error("Could not create a unique reservation code.");
}

// STEP 10: claimGiftUnits returned null. Read the gift again to explain why (Phase 4 messages)
async function reservationConflictMessage(giftId) {
  const latest = await Gift.findById(giftId).lean();

  if (latest.pledgedHalalas > 0) {
    return "This gift is a group gift. Join the group gift instead.";
  }

  const { availableUnits } = getGiftStatus(latest);

  return availableUnits > 0
    ? `Only ${availableUnits} left to reserve.`
    : "Someone just reserved this gift.";
}

// STEP 11: POST /api/public/gifts/:giftId/reservations (W14, G4)
export async function createReservation(req, res) {

  // 1. check the form. 400 + one message per field (shown under each input)
  const { errors, data } = validateReservationInput(req.body);

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ success: false, message: "Please check the form.", errors });
  }

  // 2. the gift exists
  const gift = await Gift.findById(req.params.giftId).lean();

  if (!gift) {
    return res.status(404).json({ success: false, message: "Gift not found." });
  }

  // 3. its wishlist is open to guests
  const found = await findOpenRegistry(gift.registryId);

  if (!found) {
    return wishlistUnavailable(res);
  }

  // 4. take the units ATOMICALLY. null -> someone else got them first (409 Conflict)
  const updatedGift = await claimGiftUnits(gift._id, data.units);

  if (!updatedGift) {
    const message = await reservationConflictMessage(gift._id);
    return res.status(409).json({ success: false, message });
  }

  // 5. save the reservation. If saving fails, give the units back so they aren't lost
  let reservation;

  try {
    reservation = await saveReservationWithCode({
      giftId: gift._id,
      registryId: gift.registryId,
      ...data,
    });
  } catch (error) {
    await releaseGiftUnits(gift._id, data.units);
    throw error;
  }

  // Email the code and a cancel link (G4). If the email fails, the reservation STAYS:
  // the guest still sees the code on W15, and the page tells them to save it.
  let emailSent = true;

  try {
    await sendReservationEmail({
      to: reservation.email,
      code: reservation.code,
      registryId: gift.registryId,
      giftName: gift.name,
      wishlistName: found.registry.name,
    });
  } catch {
    emailSent = false;
  }

  // 6. 201 Created. W15 shows the code; the guest's own email is fine to send back to them
  res.status(201).json({
    success: true,
    message: "Gift reserved.",
    data: {
      reservation: {
        id: reservation._id,
        code: reservation.code,
        email: reservation.email,
        units: reservation.units,
      },
      gift: toPublicGift(updatedGift),
      emailSent,   // W15 says "we emailed your code" only when this is true
    },
  });
}

// STEP 12: clean a typed code so "  k7q2mz " works the same as "K7Q2MZ" (only real strings)
function cleanCode(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

// One answer for every "not found" case, so someone guessing codes learns nothing (G5)
function reservationNotFound(res) {
  return res.status(404).json({ success: false, message: "We couldn't find a reservation with this code." });
}

// STEP 13: POST /api/public/registries/:registryId/reservations/lookup (W16, G5)
// The code comes in the BODY, so it never appears in URLs or server logs.
export async function lookupReservation(req, res) {
  const code = cleanCode(req.body?.code);

  // a code is always exactly 6 characters
  if (code.length !== 6) {
    return reservationNotFound(res);
  }

  // the code must belong to a reservation on THIS wishlist
  const reservation = await Reservation.findOne({ code, registryId: req.params.registryId }).lean();

  if (!reservation) {
    return reservationNotFound(res);
  }

  // the card shows the gift name and the wishlist name (load both at the same time)
  const [gift, registry] = await Promise.all([
    Gift.findById(reservation.giftId).lean(),
    Registry.findById(reservation.registryId).lean(),
  ]);

  // no email in the answer: the card doesn't need it
  res.json({
    success: true,
    data: {
      reservation: {
        id: reservation._id,
        code: reservation.code,
        displayName: reservation.displayName,
        units: reservation.units,
      },
      giftName: gift ? gift.name : "",
      wishlistName: registry ? registry.name : "",
    },
  });
}

// STEP 14: POST /api/public/registries/:registryId/reservations/cancel (W16, G5)
// The code is the proof the reservation is yours (an id alone isn't enough).
export async function cancelReservation(req, res) {
  const code = cleanCode(req.body?.code);

  if (code.length !== 6) {
    return reservationNotFound(res);
  }

  // find AND delete in ONE operation. If two cancel requests arrive together,
  // only one gets the reservation back; the other gets null.
  const deleted = await Reservation.findOneAndDelete({ code, registryId: req.params.registryId }).lean();

  if (!deleted) {
    return reservationNotFound(res);
  }

  // only the request that really deleted it gives the units back -> the gift is available again
  await releaseGiftUnits(deleted.giftId, deleted.units);

  res.json({ success: true, message: "Reservation cancelled.", data: { id: deleted._id } });
}

// SAR 50 in halalas (G6)
const MIN_PLEDGE_HALALAS = 5000;

// STEP 15: Phase 4 pledge rules, in halalas. Returns the error message, or null if the pledge is OK.
// Used BEFORE saving, and again AFTER a failed atomic update to explain why.
function pledgeProblem(gift, amountHalalas) {
  if (!gift.isGroupGift || !gift.priceHalalas) {
    return "This gift isn't open for group gifting.";
  }

  // a gift is EITHER reserved OR a group gift, never both
  if (gift.reservedUnits > 0) {
    return "This gift is already reserved.";
  }

  const remaining = gift.priceHalalas - (gift.pledgedHalalas || 0);

  if (remaining <= 0) {
    return "This gift is fully funded. Pledges are closed.";
  }

  // SAR 50 minimum, unless less than SAR 50 is left (then the rest is allowed)
  const minimum = Math.min(MIN_PLEDGE_HALALAS, remaining);

  if (amountHalalas < minimum) {
    return `Minimum contribution is SAR ${halalasToSar(minimum)}.`;
  }

  if (amountHalalas > remaining) {
    return `Maximum is SAR ${halalasToSar(remaining)}.`;
  }

  return null;
}

// STEP 16: add the amount ATOMICALLY (NFR4): pledged + amount must stay <= price,
// and the gift must have no reservations. Returns the updated gift, or null.
async function claimPledge(giftId, amountHalalas) {
  return Gift.findOneAndUpdate(
    {
      _id: giftId,
      reservedUnits: 0,
      $expr: { $lte: [{ $add: ["$pledgedHalalas", amountHalalas] }, "$priceHalalas"] },
    },
    { $inc: { pledgedHalalas: amountHalalas } },
    { returnDocument: "after" }
  ).lean();
}

// STEP 17: give the amount back if saving the pledge fails. Never below 0.
async function releasePledge(giftId, amountHalalas) {
  await Gift.updateOne(
    { _id: giftId, pledgedHalalas: { $gte: amountHalalas } },
    { $inc: { pledgedHalalas: -amountHalalas } }
  );
}

// STEP 18: POST /api/public/gifts/:giftId/contributions (W17, G6, G8). Pledges only, no payments.
export async function createContribution(req, res) {

  // 1. check the form (name + valid SAR amount -> halalas)
  const { errors, data } = validateContributionInput(req.body);

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ success: false, message: "Please check the form.", errors });
  }

  // 2. the gift exists
  const gift = await Gift.findById(req.params.giftId).lean();

  if (!gift) {
    return res.status(404).json({ success: false, message: "Gift not found." });
  }

  // 3. its wishlist is open to guests
  if (!(await findOpenRegistry(gift.registryId))) {
    return wishlistUnavailable(res);
  }

  // 4. the Phase 4 rules: group gift, not reserved, not fully funded, SAR 50 minimum, max = remaining
  const problem = pledgeProblem(gift, data.amountHalalas);

  if (problem) {
    return res.status(409).json({ success: false, message: problem });
  }

  // 5. add the amount ATOMICALLY. null -> someone pledged at the same moment
  const updatedGift = await claimPledge(gift._id, data.amountHalalas);

  if (!updatedGift) {
    const latest = await Gift.findById(gift._id).lean();
    const message = pledgeProblem(latest, data.amountHalalas) || "Someone just pledged. Please try again.";
    return res.status(409).json({ success: false, message });
  }

  // 6. make the secret token. Only its HASH is saved; the token itself goes to the guest once
  const contributorToken = createSecretToken();
  let contribution;

  try {
    contribution = await Contribution.create({
      giftId: gift._id,
      registryId: gift.registryId,
      ...data,
      tokenHash: hashToken(contributorToken),
    });
  } catch (error) {
    await releasePledge(gift._id, data.amountHalalas);   // give the amount back
    throw error;
  }

  // 7. 201. The token is sent ONCE; guestApi.js saves it for the notes page (W18)
  res.status(201).json({
    success: true,
    message: "Pledge saved.",
    data: {
      contribution: {
        id: contribution._id,
        displayName: contribution.displayName,
        amount: halalasToSar(contribution.amountHalalas),
        isAnonymous: contribution.isAnonymous,
      },
      contributorToken,
      gift: toPublicGift(updatedGift),
    },
  });
}

// STEP 19: GET /api/public/gifts/:giftId/contributions (W17, G6, G8)
// Guests see names even when isAnonymous is true (to coordinate). Only the OWNER's view hides them.
export async function getGiftContributors(req, res) {
  const gift = await Gift.findById(req.params.giftId).lean();

  if (!gift) {
    return res.status(404).json({ success: false, message: "Gift not found." });
  }

  // the gift's wishlist must be open to guests
  if (!(await findOpenRegistry(gift.registryId))) {
    return wishlistUnavailable(res);
  }

  // this gift's pledges, oldest first
  const contributions = await Contribution.find({ giftId: gift._id }).sort({ createdAt: 1 }).lean();

  // ONLY the safe fields, amount back in SAR (NFR9: no tokens, no emails)
  res.json({
    success: true,
    data: contributions.map((item) => ({
      displayName: item.displayName,
      amount: halalasToSar(item.amountHalalas),
      isAnonymous: item.isAnonymous,
    })),
  });
}

// STEP 20: is this guest a contributor to THIS gift? (G7)
// The secret token comes in a header. We hash it and look for a pledge on this gift with that hash.
async function findContributorByToken(req, giftId) {
  const token = req.get("X-Contributor-Token");

  // a real token is always 64 characters; anything else is not a contributor (no database call)
  if (typeof token !== "string" || token.length !== 64) {
    return null;
  }

  return Contribution.findOne({ giftId, tokenHash: hashToken(token) }).lean();
}

// Only what W18 shows: author, text, time
function toPublicNote(note) {
  return {
    id: note._id,
    authorName: note.authorName,
    text: note.text,
    createdAt: note.createdAt,
  };
}

// STEP 21: GET /api/public/gifts/:giftId/notes (W18, G7). Contributors only, never the owner.
export async function getGiftNotes(req, res) {
  const gift = await Gift.findById(req.params.giftId).lean();

  if (!gift) {
    return res.status(404).json({ success: false, message: "Gift not found." });
  }

  if (!(await findOpenRegistry(gift.registryId))) {
    return wishlistUnavailable(res);
  }

  // 403 Forbidden: we know who this is, but they didn't pledge to this gift
  const contributor = await findContributorByToken(req, gift._id);

  if (!contributor) {
    return res.status(403).json({ success: false, message: "Only contributors to this gift can see notes." });
  }

  // oldest first, like a chat
  const notes = await Note.find({ giftId: gift._id }).sort({ createdAt: 1 }).lean();

  res.json({ success: true, data: notes.map(toPublicNote) });
}

// STEP 22: POST /api/public/gifts/:giftId/notes (W18, G7). Only contributors to THIS gift can post.
export async function addNote(req, res) {

  // 1. not empty, at most 300 characters
  const { errors, data } = validateNoteInput(req.body);

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ success: false, message: "Please check the form.", errors });
  }

  // 2. the gift exists
  const gift = await Gift.findById(req.params.giftId).lean();

  if (!gift) {
    return res.status(404).json({ success: false, message: "Gift not found." });
  }

  // 3. its wishlist is open to guests
  if (!(await findOpenRegistry(gift.registryId))) {
    return wishlistUnavailable(res);
  }

  // 4. the secret token proves this guest pledged to THIS gift
  const contributor = await findContributorByToken(req, gift._id);

  if (!contributor) {
    return res.status(403).json({ success: false, message: "Only contributors to this gift can post notes." });
  }

  // 5. the author's name comes from their PLEDGE, not from the page (nobody can post as someone else)
  const note = await Note.create({
    giftId: gift._id,
    contributionId: contributor._id,
    authorName: contributor.displayName,
    text: data.text,
  });

  res.status(201).json({ success: true, message: "Note posted.", data: toPublicNote(note) });
}

// STEP 23: POST /api/public/registries/:registryId/reports (W19). Saved as "open" for the admin (FR-D4).
export async function createReport(req, res) {

  // 1. a reason from the list, details at most 300 characters
  const { errors, data } = validateReportInput(req.body);

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ success: false, message: "Please check the form.", errors });
  }

  // 2. the wishlist is open to guests
  const found = await findOpenRegistry(req.params.registryId);

  if (!found) {
    return wishlistUnavailable(res);
  }

  const { registry } = found;

  // 3. only PUBLIC wishlists can be reported (hidden buttons don't protect APIs)
  if (registry.visibility !== "public") {
    return res.status(403).json({ success: false, message: "Only public wishlists can be reported." });
  }

  // 4. a reported gift must belong to THIS wishlist
  if (data.giftId) {
    const gift = await Gift.findOne({ _id: data.giftId, registryId: registry._id }).lean();

    if (!gift) {
      return res.status(404).json({ success: false, message: "Gift not found in this wishlist." });
    }
  }

  // 5. save it. status starts as "open" (the model's default)
  const report = await Report.create({
    registryId: registry._id,
    giftId: data.giftId,
    type: data.giftId ? "gift" : "registry",
    reason: data.reason,
    details: data.details,
  });

  res.status(201).json({
    success: true,
    message: "Thanks, our team will review this.",
    data: { id: report._id },
  });
}