import express from "express";
import OccasionType from "../models/OccasionType.js";
import { sendSuccess } from "../utils/apiResponse.js";

const router = express.Router();

// List the active occasion types, sorted by name.
router.get("/", async (req, res, next) => {
  try {
    const occasions = await OccasionType.find({ isActive: true }, { name: 1 })
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 })
      .lean();

    const data = occasions.map((occasion) => ({
      id: occasion._id,
      name: occasion.name,
    }));

    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
});

export default router;
