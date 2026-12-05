import Gift from "../models/Gift.js";
import Reservation from "../models/Reservation.js";
import Contribution from "../models/Contribution.js";
import Note from "../models/Note.js";

export async function deleteGiftAndRelated(giftId) {
  // Delete the gift first, so no new reservation or pledge can attach to it.
  await Gift.deleteOne({ _id: giftId });

  // Then remove everything that pointed at it. These don't depend on each other.
  await Promise.all([
    Reservation.deleteMany({ giftId }),
    Contribution.deleteMany({ giftId }),
    Note.deleteMany({ giftId }),
  ]);
}
