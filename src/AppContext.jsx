import {
  registerUser,
  loginUser,
  logoutUser,
  requestPasswordReset,
  resetPassword,
  getCurrentUser,
  getCurrentUserId,
  refreshCurrentUser,
  subscribeAuth,
} from "./services/authSession.js";

//Helper Functions
const STORAGE_KEYS = {
  gifts: "omnia_gifts",
  reservations: "omnia_reservations",
  contributions: "omnia_contributions",
  notes: "omnia_notes",
  users: "omnia_users",
  reports: "omnia_reports",
  registries: "omnia_registries",
  stores: "omnia_supported_stores",
  occasionTypes: "omnia_occasion_types",
};

function readList(key) {
  const value = localStorage.getItem(key);
  return value ? JSON.parse(value) : [];
}

function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
  window.dispatchEvent(new Event("omnia:data-changed"));
  return list;
}

function createId() {
  return crypto.randomUUID();
}

function addRecord(key, data) {
  const records = readList(key);

  const record = {
    id: createId(),
    ...data,
    createdAt: new Date().toISOString(),
  };

  saveList(key, [...records, record]);
  return record;
}

//Account Functions

// Authentication is handled by the backend through
// the shared authentication session service.

export {
  registerUser,
  loginUser,
  logoutUser,
  requestPasswordReset,
  resetPassword,
  getCurrentUser,
  getCurrentUserId,
  refreshCurrentUser,
  subscribeAuth,
};

//Registry Owner Functions
export const VISIBILITY = {
  PUBLIC: "public",
  LINK_ONLY: "linkOnly",
  PRIVATE: "private",
};

export const REGISTRY_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
};

export const NOTE_MAX_LENGTH = 200;
function requireLogin() {
  const userId = getCurrentUserId();
  if (!userId) {
    throw new Error("Please log in first.");
  }
  return userId;
}

function buildRegistry(registryData) {
  return {
    ownerId: requireLogin(),
    name: registryData.name?.trim() ?? "",
    occasionTypeId: registryData.occasionTypeId ?? null,
    date: registryData.date || null,
    note: registryData.note ? registryData.note.trim() : "",
    visibility: VISIBILITY.LINK_ONLY,
    status: REGISTRY_STATUS.DRAFT,
    isHidden: false,
  };
}

function buildGift(giftData) {
  return {
    registryId: giftData.registryId,
    name: giftData.name?.trim() ?? "",
       price:
      giftData.price === "" || giftData.price == null
        ? null
        : Number(giftData.price),
    quantity: Number(giftData.quantity) || 1,
    notes: giftData.notes?.trim() ?? "",
    imageUrl: giftData.imageUrl ?? null,
    productUrl: giftData.productUrl ?? null,
    storeName: giftData.storeName ?? null,
    isGroupGift: giftData.isGroupGift === true,
  };
}

// Occasion types the owner can pick from on W5 (only the ones the admin left active).
export function getActiveOccasionTypes() {
  return readList(STORAGE_KEYS.occasionTypes).filter(
    (occasionType) => occasionType.isActive === true
  );
}
// Shared checks for registry fields.
function validateRegistryFields(data, isDraft = false) {
  if (!data.name?.trim()) {
    throw new Error("Registry name is required.");
  }

  if (!isDraft && !data.occasionTypeId) {
    throw new Error("Occasion type is required.");
  }

  if (data.note && data.note.trim().length > NOTE_MAX_LENGTH) {
    throw new Error(`Note cannot exceed ${NOTE_MAX_LENGTH} characters.`);
  }

  if (
    data.visibility &&
    !Object.values(VISIBILITY).includes(data.visibility)
  ) {
    throw new Error("Invalid registry visibility.");
  }
}

// Create a registry.
export function createRegistry(registryData) {
  validateRegistryFields(registryData, false);

  return addRecord(STORAGE_KEYS.registries, buildRegistry(registryData));
}

// Save or update an unfinished registry.
export function saveRegistryDraft(registryData) {
  if (!registryData.id) {
    validateRegistryFields(registryData, true);

    return addRecord(
      STORAGE_KEYS.registries,
      buildRegistry(registryData)
    );
  }

  return updateRegistry(registryData.id, registryData);
}

// Update registry details, change visibility, or publish a draft.
export function updateRegistry(registryId, changes) {
  const registries = readList(STORAGE_KEYS.registries);
  const registryIndex = registries.findIndex(
    (registry) => registry.id === registryId
  );

  if (registryIndex === -1) {
    throw new Error("Registry not found.");
  }

  const current = registries[registryIndex];

  if (current.ownerId !== requireLogin()) {
    throw new Error("Only the owner can update this registry.");
  }

  const { id, ownerId, isHidden, createdAt, ...safeChanges } = changes;

  const updated = {
    ...current,
    ...safeChanges,
    updatedAt: new Date().toISOString(),
  };

  validateRegistryFields(
    updated,
    updated.status === REGISTRY_STATUS.DRAFT
  );

  if (!Object.values(REGISTRY_STATUS).includes(updated.status)) {
    throw new Error("Invalid registry status.");
  }

  registries[registryIndex] = updated;
  saveList(STORAGE_KEYS.registries, registries);

  return updated;
}         

// Finds a registry and checks the current user owns it. Returns the registry.
// Used by every gift function, so the owner check is written once.
function getOwnedRegistry(registryId) {
  const registry = readList(STORAGE_KEYS.registries).find(
    (item) => item.id === registryId
  );

  if (!registry) {
    throw new Error("Registry not found.");
  }

  if (registry.ownerId !== requireLogin()) {
    throw new Error("Only the owner can modify this registry.");
  }

  return registry;
}

// Shared checks for gift fields. `data` has already been through buildGift,
// so price and quantity are numbers or null here.
function validateGiftFields(data) {
  if (!data.name?.trim()) {
    throw new Error("Gift name is required.");
  }

  if (
    data.price !== null &&
    (!Number.isFinite(data.price) || data.price <= 0)
  ) {
    throw new Error("Price must be a valid amount.");
  }

  if (data.isGroupGift && data.price === null) {
    throw new Error("Group gifts need a price.");
  }

  if (!Number.isInteger(data.quantity) || data.quantity < 1) {
    throw new Error("Quantity must be a whole number of at least 1.");
  }
}
// Add a gift ([W7] "Save gift").
export function addGift(giftData) {
  getOwnedRegistry(giftData.registryId);

  const gift = buildGift(giftData);

  validateGiftFields(gift);

  return addRecord(STORAGE_KEYS.gifts, gift);
}

// Fetch product info from a URL ([W7] "Add gift" -> "Paste link").
// This is a placeholder for now. In the future, it will fetch real data from the store's website.
// The store must be in the supported stores list, and the URL must match its domain.
export function fetchProductInfo(productUrl) {
  if (!productUrl || !productUrl.trim()) {
    throw new Error("Please paste a product link.");
  }

  let url;

  try {
    url = new URL(productUrl.trim());

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Invalid protocol.");
    }
  } catch {
    throw new Error("That doesn't look like a valid link.");
  }

  
  const domain = url.hostname.toLowerCase().replace(/^www\./, "");

  const stores = readList(STORAGE_KEYS.stores);

  const store = stores.find(
    (item) =>
      item.isActive === true &&
      item.domain?.trim().toLowerCase().replace(/^www\./, "") === domain
  );

  if (!store) {
    throw new Error(
      "This store isn't supported yet. Add the gift details manually."
    );
  }

  
  return {
    name: "Sample gift",
    price: 150,
    imageUrl: null,
    productUrl: url.href,
    storeName: store.name,
    quantity: 1,
  };
}

// Update gift details or quantity ([W9] Edit gift).
export function updateGift(giftId, changes) {
  const gifts = readList(STORAGE_KEYS.gifts);
  const giftIndex = gifts.findIndex((gift) => gift.id === giftId);

  if (giftIndex === -1) {
    throw new Error("Gift not found.");
  }

  const current = gifts[giftIndex];
  getOwnedRegistry(current.registryId);

  const { id, registryId, createdAt, ...safeChanges } = changes;

  const updated = {
    ...current,
    ...safeChanges,
    updatedAt: new Date().toISOString(),
  };

  if ("price" in changes) {
    updated.price = buildGift({ price: changes.price }).price;
  }

  if ("quantity" in changes) {
    updated.quantity = buildGift({ quantity: changes.quantity }).quantity;
  }

  if ("isGroupGift" in changes) {
    updated.isGroupGift = buildGift({
      isGroupGift: changes.isGroupGift,
    }).isGroupGift;
  }

  validateGiftFields(updated);

  gifts[giftIndex] = updated;
  saveList(STORAGE_KEYS.gifts, gifts);
  return updated;
}
// Remove a gift ([W9b] confirmation).
export function removeGift(giftId) {
  const gift = readList(STORAGE_KEYS.gifts).find(
    (item) => item.id === giftId
  );

  if (!gift) {
    throw new Error("Gift not found.");
  }

  getOwnedRegistry(gift.registryId);

  return deleteGift(giftId);
}
// Get the registry's sharing link ([W11] Share wishlist).
export function getRegistryLink(registryId) {
  const registry = getOwnedRegistry(registryId);

  if (registry.status !== REGISTRY_STATUS.PUBLISHED) {
    throw new Error("Publish your wishlist before sharing it.");
  }

  return `${window.location.origin}/wishlist/${registry.id}`;
}
// Owners can view hidden, private, and draft registries.
// Guests are blocked from hidden registries, while public registries remain openly viewable.
// Link-only registries require access through a shared link.
export function canViewRegistry(registryId, accessSource) {
  const registry = readList(STORAGE_KEYS.registries).find(
    (item) => item.id === registryId
  );
  if (!registry) {
    return false;
  }
  const userId = getCurrentUserId();
 if (userId && userId === registry.ownerId) {
  return true;
}
  if (
    registry.visibility === VISIBILITY.LINK_ONLY &&
    accessSource !== "link"
  ) {
    return false;
  }
  try {
    getOpenRegistry(registryId);
  } catch {
    return false;
  }
  return true;
}




// Owner's summary of one gift for W8: the status numbers, who reserved it, and how many pledged.
export function getGiftSummary(giftId) {
  const gift = readList(STORAGE_KEYS.gifts).find((item) => item.id === giftId);

  if (!gift) {
    throw new Error("Gift not found.");
  }

  // STEP 1: only the owner can see who reserved her gifts
  getOwnedRegistry(gift.registryId);

  // STEP 2: reuse the counting we already wrote for guests (don't redo it)
  const statusResult = getGiftStatus(giftId);

  // STEP 3: one name per reservation. Anonymous guests stay hidden from the owner (G8)
  const reservedBy = readList(STORAGE_KEYS.reservations)
    .filter((item) => item.giftId === giftId)
    .map((item) => (item.isAnonymous ? "A guest (anonymous)" : item.displayName));

  // STEP 4: how many people pledged to this gift ("Group gift · 3 contributors")
  const contributorCount = readList(STORAGE_KEYS.contributions)
    .filter((item) => item.giftId === giftId).length;

  return { ...statusResult, reservedBy, contributorCount };
}


// Everything W8 needs: the owner's wishlist, its gifts with summaries, and the overall progress.
export function getRegistryWithGifts(registryId) {

  // STEP 1: owner check. Owners can see drafts, private and hidden lists (unlike getGuestWishlist)
  const registry = getOwnedRegistry(registryId);

  // STEP 2: the occasion name (same as STEP 2 of getGuestWishlist)
  const occasion = readList(STORAGE_KEYS.occasionTypes).find(
    (item) => item.id === registry.occasionTypeId
  );

  // STEP 3: this wishlist's gifts, each merged with its owner summary
  const gifts = readList(STORAGE_KEYS.gifts)
    .filter((gift) => gift.registryId === registry.id)
    .map((gift) => ({ ...gift, ...getGiftSummary(gift.id) }));

  // STEP 4: totals for "5 of 12 gifts reserved · 42%"
  const totalUnits = gifts.reduce((total, gift) => total + gift.quantity, 0);
  const reservedUnits = gifts.reduce((total, gift) => total + gift.reservedUnits, 0);
  const percent = totalUnits === 0 ? 0 : Math.round((reservedUnits / totalUnits) * 100);

  return {
    registry,
    occasionName: occasion ? occasion.name : "",
    gifts,
    totalUnits,
    reservedUnits,
    percent,
  };
}


//Guest Functions

export function getOwnerRegistries() {
  const ownerId = getCurrentUserId();

  // Get all wishlists belonging to the current user
  const registries = readList(STORAGE_KEYS.registries)
    .filter((registry) => registry.ownerId === ownerId);

  // Sort wishlists from newest to oldest
  registries.sort((a, b) =>
    new Date(b.createdAt) - new Date(a.createdAt)
  );

  // Get the information needed for each wishlist card
  return registries.map((registry) => {
    const summary = getRegistryWithGifts(registry.id);

    return {
      id: registry.id,
      name: registry.name,
      occasionName: summary.occasionName,
      date: registry.date ?? null,
      status: registry.status,
      visibility: registry.visibility,
      isHidden: registry.isHidden,
      reservedUnits: summary.reservedUnits,
      totalUnits: summary.totalUnits,
    };
  });
}

// Find a wishlist guests are allowed to open (G1): exists, not private, not hidden, owner not suspended.
function getOpenRegistry(registryId) {
  const registries = readList(STORAGE_KEYS.registries);
  const registry = registries.find((item) => item.id === registryId);

  if (
  !registry ||
  registry.visibility === VISIBILITY.PRIVATE ||
  registry.status === REGISTRY_STATUS.DRAFT ||
  registry.isHidden
) {
    throw new Error("This wishlist isn't available.");
  }

  const users = readList(STORAGE_KEYS.users);
  const owner = users.find((user) => user.id === registry.ownerId);

  if (owner && owner.status === "suspended") {
    throw new Error("This wishlist isn't available.");
  }

  return registry;
}

export const GIFT_STATUS = {
  AVAILABLE: "available",
  PARTLY_RESERVED: "partlyReserved",
  RESERVED: "reserved",
  GROUP_IN_PROGRESS: "groupInProgress",
  FULLY_FUNDED: "fullyFunded",
};

// Work out a gift's status from its reservations and pledges (G3). Nothing is stored.
export function getGiftStatus(giftId) {
  const gift = readList(STORAGE_KEYS.gifts).find((item) => item.id === giftId);

  if (!gift) {
    throw new Error("Gift not found.");
  }

  // STEP 1: count reserved units and pledged money for THIS gift
  const quantity = gift.quantity || 1;

  const reservedUnits = readList(STORAGE_KEYS.reservations)
    .filter((item) => item.giftId === giftId)
    .reduce((total, item) => total + item.units, 0);

  const pledged = readList(STORAGE_KEYS.contributions)
    .filter((item) => item.giftId === giftId)
    .reduce((total, item) => total + item.amount, 0);

  // STEP 2: decide the status (group gift first, then reservations)
  let status;

  if (pledged > 0) {
    status = pledged >= gift.price ? GIFT_STATUS.FULLY_FUNDED : GIFT_STATUS.GROUP_IN_PROGRESS;
  } else if (reservedUnits >= quantity) {
    status = GIFT_STATUS.RESERVED;
  } else if (reservedUnits > 0) {
    status = GIFT_STATUS.PARTLY_RESERVED;
  } else {
    status = GIFT_STATUS.AVAILABLE;
  }

  // STEP 3: return the status AND the numbers the screens need (e.g. "1 of 3 reserved", progress bar)
  return {
    status,
    quantity,
    reservedUnits,
    pledged,
    remaining: Math.round(((gift.price || 0) - pledged) * 100) / 100,
  };
}

//Admin Functions


// Delete a gift and its related reservations, contributions, and notes.
export function deleteGift(giftId) {
  const gifts = readList(STORAGE_KEYS.gifts);
  const gift = gifts.find((item) => item.id === giftId);

  if (!gift) {
    throw new Error("Gift not found.");
  }

  saveList(
    STORAGE_KEYS.gifts,
    gifts.filter((item) => item.id !== giftId)
  );

  const reservations = readList(STORAGE_KEYS.reservations);
  saveList(
    STORAGE_KEYS.reservations,
    reservations.filter((item) => item.giftId !== giftId)
  );

  const contributions = readList(STORAGE_KEYS.contributions);
  saveList(
    STORAGE_KEYS.contributions,
    contributions.filter((item) => item.giftId !== giftId)
  );

  const notes = readList(STORAGE_KEYS.notes);
  saveList(
    STORAGE_KEYS.notes,
    notes.filter((item) => item.giftId !== giftId)
  );

  return { success: true, deletedGift: gift };
}

// Read the same records used by owners, guests, and accounts.
export function getAdminData() {
  return Object.fromEntries(
    Object.entries(STORAGE_KEYS).map(([name, key]) => [name, readList(key)])
  );
}

// Suspend or reactivate an account. Session handling belongs to Account Functions.
export function updateUserStatus(userId, status, reason = "") {
  if (!["active", "suspended"].includes(status)) {
    throw new Error("Status must be 'active' or 'suspended'.");
  }
  const users = readList(STORAGE_KEYS.users);
  const index = users.findIndex((user) => user.id === userId);
  if (index === -1) throw new Error("User not found.");
  if (status === "suspended" && String(users[index].role).toLowerCase() === "admin") {
    throw new Error("Administrator accounts cannot be suspended.");
  }
  users[index] = {
    ...users[index], status,
    suspensionReason: status === "suspended" ? reason.trim() : "",
    updatedAt: new Date().toISOString(),
  };
  saveList(STORAGE_KEYS.users, users);
  return users[index];
}

// Mark a report as resolved or dismissed, with an optional review note.
export function updateReportStatus(reportId, status, review = {}) {
  if (!["resolved", "dismissed"].includes(status)) {
    throw new Error("Status must be 'resolved' or 'dismissed'.");
  }
  const reports = readList(STORAGE_KEYS.reports);
  const index = reports.findIndex((report) => report.id === reportId);
  if (index === -1) throw new Error("Report not found.");
  reports[index] = {
    ...reports[index], status,
    action: review.action || "none",
    decisionNote: review.note?.trim() || "",
    reviewedAt: new Date().toISOString(),
  };
  saveList(STORAGE_KEYS.reports, reports);
  return reports[index];
}

// Hide or restore a registry without changing its privacy setting.
export function setRegistryHidden(registryId, isHidden, reason = "") {
  if (typeof isHidden !== "boolean") throw new Error("isHidden must be true or false.");
  const registries = readList(STORAGE_KEYS.registries);
  const index = registries.findIndex((registry) => registry.id === registryId);
  if (index === -1) throw new Error("Registry not found.");
  registries[index] = {
    ...registries[index], isHidden,
    hiddenReason: isHidden ? reason.trim() : "",
    updatedAt: new Date().toISOString(),
  };
  saveList(STORAGE_KEYS.registries, registries);
  return registries[index];
}

function cleanStoreDomain(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Store domain is required.");
  }
  const domain = value.trim().toLowerCase()
    .replace(/^https?:\/\//, "").replace(/\/$/, "").replace(/^www\./, "");
  const labels = domain.split(".");
  if (domain.length > 253 || labels.length < 2 || labels.some(
    (label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)
  )) throw new Error("Enter a valid domain, such as example.com.");
  return domain;
}

function validateStore(data, stores, excludeId) {
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (!name) throw new Error("Store name is required.");
  const domain = cleanStoreDomain(data.domain);
  if (typeof data.isActive !== "boolean") throw new Error("isActive must be true or false.");
  if (stores.some((item) => item.id !== excludeId && (
    item.name?.trim().toLowerCase() === name.toLowerCase() ||
    (item.domain && cleanStoreDomain(item.domain) === domain)
  ))) throw new Error("This store name or domain already exists.");
  return { name, domain, isActive: data.isActive };
}

// Add a supported store, including the domain needed by product-link lookup.
export function addStore(storeData) {
  const stores = readList(STORAGE_KEYS.stores);
  const fields = validateStore({ ...storeData, isActive: true }, stores);
  return addRecord(STORAGE_KEYS.stores, fields);
}

export function updateStore(storeId, changes) {
  const stores = readList(STORAGE_KEYS.stores);
  const index = stores.findIndex((store) => store.id === storeId);
  if (index === -1) throw new Error("Store not found.");
  const fields = validateStore({ ...stores[index], ...changes }, stores, storeId);
  stores[index] = { ...stores[index], ...fields, updatedAt: new Date().toISOString() };
  saveList(STORAGE_KEYS.stores, stores);
  return stores[index];
}

function validateOccasion(data, occasions, excludeId) {
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (name.length < 2 || name.length > 30) {
    throw new Error("Occasion name must be 2–30 characters.");
  }
  if (typeof data.isActive !== "boolean") throw new Error("isActive must be true or false.");
  if (occasions.some((item) => item.id !== excludeId &&
    item.name?.trim().toLowerCase() === name.toLowerCase()
  )) throw new Error("This occasion type already exists.");
  return { name, isActive: data.isActive };
}

export function addOccasionType(occasionData) {
  const occasions = readList(STORAGE_KEYS.occasionTypes);
  const fields = validateOccasion({ ...occasionData, isActive: true }, occasions);
  return addRecord(STORAGE_KEYS.occasionTypes, fields);
}

export function updateOccasionType(occasionTypeId, changes) {
  const occasions = readList(STORAGE_KEYS.occasionTypes);
  const index = occasions.findIndex((occasion) => occasion.id === occasionTypeId);
  if (index === -1) throw new Error("Occasion type not found.");
  const fields = validateOccasion({ ...occasions[index], ...changes }, occasions, occasionTypeId);
  occasions[index] = { ...occasions[index], ...fields, updatedAt: new Date().toISOString() };
  saveList(STORAGE_KEYS.occasionTypes, occasions);
  return occasions[index];
}