import OccasionType from "../models/OccasionType.js";
import {
  AdminOccasionTypeInputError,
  parseAdminOccasionTypeInput,
} from "./adminOccasionTypeInput.js";
import { AdminOccasionTypeConflictError } from "./addAdminOccasionType.js";

export async function updateAdminOccasionType(occasionId, changes) {
  const fields = Object.keys(changes ?? {});

  if (
    fields.length === 0 ||
    fields.some((field) => field !== "name" && field !== "isActive")
  ) {
    throw new AdminOccasionTypeInputError("Send an occasion name or active status.");
  }

  const occasion = await OccasionType.findById(occasionId).lean();
  if (!occasion) return null;

  const validated = parseAdminOccasionTypeInput({ ...occasion, ...changes });
  const update = {};
  for (const field of fields) {
    update[field] = validated[field];
  }

  try {
    const updated = await OccasionType.findByIdAndUpdate(
      occasionId,
      { $set: update },
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!updated) return null;

    return {
      id: updated._id,
      name: updated.name,
      isActive: updated.isActive,
    };
  } catch (error) {
    if (error.code === 11000) {
      throw new AdminOccasionTypeConflictError("This occasion type already exists.");
    }

    throw error;
  }
}