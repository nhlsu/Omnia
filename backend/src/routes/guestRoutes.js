import { Router } from "express";
import { getPublicWishlist, getPublicGift, createReservation } from "../controllers/guestController.js";
import { guestWriteLimiter } from "../middleware/guestRateLimits.js";

// All guest routes. They are mounted under /api/public, so this one is
// GET /api/public/registries/:registryId
const router = Router();

router.get("/registries/:registryId", getPublicWishlist);
router.get("/gifts/:giftId", getPublicGift);
// the limiter runs FIRST (stops spam), then the controller
router.post("/gifts/:giftId/reservations", guestWriteLimiter, createReservation);

export default router;