import { halalasToSar } from "./guestHelpers.js";

// Same statuses as Phase 4 (FG-3)
export const GIFT_STATUS = {
  AVAILABLE: "available",
  PARTLY_RESERVED: "partlyReserved",
  RESERVED: "reserved",
  GROUP_IN_PROGRESS: "groupInProgress",
  FULLY_FUNDED: "fullyFunded",
};

// Work out a gift's status from its counters (G3). Nothing is stored, it's calculated every time.
// The gift already has reservedUnits and pledgedHalalas, so no filter/reduce like Phase 4.
export function getGiftStatus(gift) {

  // STEP 1: read the numbers (missing counters count as 0, missing quantity as 1)
  const quantity = gift.quantity || 1;
  const reservedUnits = gift.reservedUnits || 0;
  const pledgedHalalas = gift.pledgedHalalas || 0;
  const priceHalalas = gift.priceHalalas || 0;

  // STEP 2: decide the status (group gift first, then reservations), same order as Phase 4
  let status;

  if (pledgedHalalas > 0) {
    status = pledgedHalalas >= priceHalalas ? GIFT_STATUS.FULLY_FUNDED : GIFT_STATUS.GROUP_IN_PROGRESS;
  } else if (reservedUnits >= quantity) {
    status = GIFT_STATUS.RESERVED;
  } else if (reservedUnits > 0) {
    status = GIFT_STATUS.PARTLY_RESERVED;
  } else {
    status = GIFT_STATUS.AVAILABLE;
  }

  // STEP 3: the numbers the screens need. Money goes back to SAR for the pages
  return {
    status,
    quantity,
    reservedUnits,
    availableUnits: Math.max(quantity - reservedUnits, 0),   // never below 0
    pledged: halalasToSar(pledgedHalalas),
    remaining: halalasToSar(Math.max(priceHalalas - pledgedHalalas, 0)),
  };
}