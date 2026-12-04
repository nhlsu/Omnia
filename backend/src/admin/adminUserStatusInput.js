export class AdminUserStatusInputError extends Error {}

export function parseAdminUserStatusInput(input) {
  const status = input?.status;

  if (status !== "active" && status !== "suspended") {
    throw new AdminUserStatusInputError(
      "Status must be 'active' or 'suspended'."
    );
  }

  if (status === "active") {
    return { status, suspensionReason: "" };
  }

  const reason = input.reason;

  if (typeof reason !== "string" || !reason.trim()) {
    throw new AdminUserStatusInputError("A suspension reason is required.");
  }

  const suspensionReason = reason.trim();

  if (suspensionReason.length > 200) {
    throw new AdminUserStatusInputError(
      "Suspension reason must be 200 characters or fewer."
    );
  }

  return { status, suspensionReason };
}