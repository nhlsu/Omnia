// Product link preview (FR-O2). Mounted at /api/products.
// The handlers live in controllers/productController.js.

import { Router } from "express";
import fakeOwner from "../middleware/fakeOwner.js";
import { previewProductLink } from "../controllers/productController.js";

const router = Router();
router.use(fakeOwner);

router.post("/preview", previewProductLink);

export default router;
