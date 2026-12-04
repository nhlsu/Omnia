import { Router } from "express";
import {
  getPublicWishlist,
  getPublicGift,
  createReservation,
  lookupReservation,
  cancelReservation,
} from "../controllers/guestController.js";
import { guestWriteLimiter, reservationCodeLimiter } from "../middleware/guestRateLimits.js";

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

export default router;