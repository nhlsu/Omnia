import { Router } from "express";
import { guestWriteLimiter, reservationCodeLimiter } from "../middleware/guestRateLimits.js";
import {
  getPublicWishlist,
  getPublicGift,
  createReservation,
  lookupReservation,
  cancelReservation,
  createContribution,
  getGiftContributors,
  getGiftNotes,
  addNote,
  createReport,
} from "../controllers/guestController.js";

// All guest routes. They are mounted under /api/public, so this one is
// GET /api/public/registries/:registryId
const router = Router();

router.get("/registries/:registryId", getPublicWishlist);
router.get("/gifts/:giftId", getPublicGift);
// the limiter runs FIRST (stops spam), then the controller
router.post("/gifts/:giftId/reservations", guestWriteLimiter, createReservation);
// G5: the code is in the body, and code attempts are limited (stops guessing)
router.post("/registries/:registryId/reservations/lookup", reservationCodeLimiter, lookupReservation);
router.post("/registries/:registryId/reservations/cancel", reservationCodeLimiter, cancelReservation);
// G6: pledge to a group gift (same spam limit as reservations)
router.post("/gifts/:giftId/contributions", guestWriteLimiter, createContribution);
// G6: who pledged to this group gift (reading only, so no write limiter)
router.get("/gifts/:giftId/contributions", getGiftContributors);
// G7: group gift notes, contributors only (the token is checked in the controller)
router.get("/gifts/:giftId/notes", getGiftNotes);
router.post("/gifts/:giftId/notes", guestWriteLimiter, addNote);
router.post("/registries/:registryId/reports", guestWriteLimiter, createReport);

export default router;