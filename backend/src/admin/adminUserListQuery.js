export class AdminUserQueryError extends Error {}

export function parseAdminUserListQuery({
  search = "",
  page = "1",
  limit = "20",
} = {}) {
  if (typeof search !== "string" || search.trim().length > 100) {
    throw new AdminUserQueryError("Search must be text of up to 100 characters");
  }

  for (const [name, value] of Object.entries({ page, limit })) {
    if (
      typeof value !== "string" ||
      !/^[1-9]\d*$/.test(value) ||
      !Number.isSafeInteger(Number(value))
    ) {
      throw new AdminUserQueryError(`${name} must be a positive integer`);
    }
  }

  if (Number(limit) > 100) {
    throw new AdminUserQueryError("limit must be 100 or less");
  }

  return {
    search: search.trim(),
    page: Number(page),
    limit: Number(limit),
  };
}