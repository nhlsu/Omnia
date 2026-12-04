import { Router } from "express";
import { getPublicWishlist, getPublicGift } from "../controllers/guestController.js";

// All guest routes. They are mounted under /api/public, so this one is
// GET /api/public/registries/:registryId
const router = Router();

router.get("/registries/:registryId", getPublicWishlist);
router.get("/gifts/:giftId", getPublicGift);

export default router;