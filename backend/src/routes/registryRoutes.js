// Registry Owner API (FR-O1, FR-O3..O7). Mounted at /api/registries.
// The handlers live in controllers/registryController.js.

import { Router } from "express";
import fakeOwner from "../middleware/fakeOwner.js";
import {
  listRegistries,
  createRegistry,
  getRegistry,
  updateRegistry,
  getShareLink,
  addGift,
  updateGift,
  deleteGift,
  handleValidationError,
} from "../controllers/registryController.js";

const router = Router();
router.use(fakeOwner);

// ----- Registries -----
router.get("/", listRegistries); // [W4]
router.post("/", createRegistry); // [W5]
router.get("/:registryId", getRegistry); // [W8]
router.patch("/:registryId", updateRegistry); // [W5][W10]
router.get("/:registryId/share", getShareLink); // [W11]

// ----- Gifts -----
router.post("/:registryId/gifts", addGift); // [W6][W7][W7b]
router.patch("/:registryId/gifts/:giftId", updateGift); // [W9]
router.delete("/:registryId/gifts/:giftId", deleteGift); // [W9b]

router.use(handleValidationError);

export default router;
