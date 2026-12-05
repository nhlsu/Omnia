// Product link preview (FR-O2). Mounted at /api/products.
// The handlers live in controllers/productController.js.

import { Router } from "express";
import { previewProductLink } from "../controllers/productController.js";

const router = Router();

router.post("/preview", previewProductLink);

export default router;
