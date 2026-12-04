export class AdminOccasionTypeInputError extends Error {}

export function parseAdminOccasionTypeInput(input) {
  const { name, isActive } = input ?? {};
  const cleanName = typeof name === "string" ? name.trim() : "";

  if (cleanName.length < 2 || cleanName.length > 30) {
    throw new AdminOccasionTypeInputError(
      "Occasion name must be 2–30 characters."
    );
  }

  if (typeof isActive !== "boolean") {
    throw new AdminOccasionTypeInputError("isActive must be true or false.");
  }

  return { name: cleanName, isActive };
}