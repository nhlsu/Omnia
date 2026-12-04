import OccasionType from "../models/OccasionType.js";
import { parseAdminOccasionTypeInput } from "./adminOccasionTypeInput.js";

export class AdminOccasionTypeConflictError extends Error {}

export async function addAdminOccasionType(input) {
  const fields = parseAdminOccasionTypeInput({ ...input, isActive: true });

  try {
    const occasion = await OccasionType.create(fields);

    return {
      id: occasion._id,
      name: occasion.name,
      isActive: occasion.isActive,
    };
  } catch (error) {
    if (error.code === 11000) {
      throw new AdminOccasionTypeConflictError(
        "This occasion type already exists."
      );
    }

    throw error;
  }
}