export class AdminStoreInputError extends Error {}

function cleanStoreDomain(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AdminStoreInputError("Store domain is required.");
  }

  const domain = value.trim().toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "")
    .replace(/^www\./, "");

  const labels = domain.split(".");
  const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

  if (
    domain.length > 253 ||
    labels.length < 2 ||
    labels.some((label) => !validLabel.test(label))
  ) {
    throw new AdminStoreInputError("Enter a valid domain, such as example.com.");
  }

  return domain;
}

export function parseAdminStoreInput(input) {
  const { name, domain, isActive } = input ?? {};

  if (typeof name !== "string" || !name.trim()) {
    throw new AdminStoreInputError("Store name is required.");
  }

  const cleanedDomain = cleanStoreDomain(domain);

  if (typeof isActive !== "boolean") {
    throw new AdminStoreInputError("isActive must be true or false.");
  }

  return { name: name.trim(), domain: cleanedDomain, isActive };
}