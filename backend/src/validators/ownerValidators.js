// Server-side validation for the Registry Owner section (FR-O1..O5).
// Each validator returns { value, errors }: value holds only allowed fields, errors is {} when valid.

import { VISIBILITY, REGISTRY_STATUS } from "../models/Registry.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTES_MAX_LENGTH = 500;
const APP_TIME_ZONE = "Asia/Riyadh";

// Today's date in Saudi time as YYYY-MM-DD (en-CA formats dates that way).
function todayString() {
  return new Date().toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
}

// True only for a real calendar date in YYYY-MM-DD form.
// Date accepts e.g. 2026-02-31 and rolls it over to 2026-03-03, so we round-trip
// the string and reject it if it comes back different.
function isRealDate(str) {
  if (typeof str !== "string" || !DATE_PATTERN.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function isSent(body, field) {
  return body[field] !== undefined;
}

function hasTwoDecimalsMax(n) {
  return Math.abs(Math.round(n * 100) - n * 100) < 1e-9;
}

function isValidUrl(str, protocols = ["http:", "https:"]) {
  try {
    return protocols.includes(new URL(str).protocol);
  } catch {
    return false;
  }
}

function checkText(body, field, { min = 0, max, required, label }, value, errors) {
  if (!isSent(body, field) || body[field] === null) {
    if (required) errors[field] = `${label} is required.`;
    return;
  }
  if (typeof body[field] !== "string") {
    errors[field] = `${label} must be text.`;
    return;
  }
  const text = body[field].trim();
  if (required && !text) errors[field] = `${label} is required.`;
  else if (text.length < min || text.length > max)
    errors[field] = `${label} must be ${min ? `${min}–` : "at most "}${max} characters.`;
  else value[field] = text;
}

function checkOptionalUrl(body, field, label, value, errors) {
  if (!isSent(body, field)) return;
  const raw = body[field];
  if (raw === null || raw === "") {
    value[field] = null;
  } else if (typeof raw !== "string" || !isValidUrl(raw.trim())) {
    errors[field] = `${label} must be a valid http(s) URL.`;
  } else {
    value[field] = raw.trim();
  }
}

/**
 * Create / edit registry (FR-O1, FR-O7).
 * @param options { isDraft, isUpdate } — draft: occasion optional; update: unsent fields are left alone
 */
export function validateRegistryInput(body = {}, { isDraft = false, isUpdate = false } = {}) {
  const value = {};
  const errors = {};

  if (!isUpdate || isSent(body, "name")) {
    checkText(body, "name", { min: 3, max: 60, required: true, label: "Registry name" }, value, errors);
  }

  if (!isUpdate || isSent(body, "occasionTypeId")) {
    const id = body.occasionTypeId;
    if (id === undefined || id === null || id === "") {
      if (!isDraft) errors.occasionTypeId = "Occasion type is required.";
      else if (isSent(body, "occasionTypeId")) value.occasionTypeId = null;
    } else if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
      errors.occasionTypeId = "Invalid occasion type.";
    } else {
      value.occasionTypeId = id;
    }
  }

  if (isSent(body, "date")) {
    const date = body.date;
    if (date === null || date === "") {
      value.date = null;
    } else if (!isRealDate(date)) {
      errors.date = "Date must be a valid date (YYYY-MM-DD).";
    } else if (date < todayString()) {
      errors.date = "Date cannot be in the past.";
    } else {
      value.date = date;
    }
  }

  if (isSent(body, "note")) {
    if (body.note === null) value.note = "";
    else checkText(body, "note", { max: 200, label: "Note" }, value, errors);
  }

  if (isSent(body, "visibility")) {
    if (VISIBILITY.includes(body.visibility)) value.visibility = body.visibility;
    else errors.visibility = "Invalid registry visibility.";
  }

  // On update, status "published" may arrive without occasionTypeId; the validator can't
  // see the stored registry, so the controller must check the stored occasion before publishing.
  if (isSent(body, "status")) {
    if (REGISTRY_STATUS.includes(body.status)) value.status = body.status;
    else errors.status = "Invalid registry status.";
  }

  return { value, errors };
}

/**
 * Add / edit gift (FR-O3, FR-O4).
 * @param options { isUpdate } — unsent fields are left alone
 */
export function validateGiftInput(body = {}, { isUpdate = false } = {}) {
  const value = {};
  const errors = {};

  if (!isUpdate || isSent(body, "name")) {
    checkText(body, "name", { min: 2, max: 80, required: true, label: "Gift name" }, value, errors);
  }

  if (isSent(body, "price")) {
    const raw = body.price;
    if (raw === null || raw === "") {
      value.priceHalalas = null;
    } else {
      const price = typeof raw === "string" ? Number(raw.trim()) : raw;
      if (typeof price !== "number" || !Number.isFinite(price) || price <= 0 || !hasTwoDecimalsMax(price)) {
        errors.price = "Price must be a positive amount with at most 2 decimals.";
      } else {
        // Rounding clears float noise, e.g. 19.99 * 100 = 1998.9999999999998.
        value.priceHalalas = Math.round(price * 100);
      }
    }
  } else if (!isUpdate) {
    value.priceHalalas = null;
  }

  if (isSent(body, "quantity")) {
    const raw = body.quantity;
    const quantity = typeof raw === "string" ? Number(raw.trim()) : raw;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      errors.quantity = "Quantity must be a whole number from 1 to 20.";
    } else {
      value.quantity = quantity;
    }
  } else if (!isUpdate) {
    value.quantity = 1;
  }

  if (isSent(body, "notes")) {
    if (body.notes === null) value.notes = "";
    else checkText(body, "notes", { max: NOTES_MAX_LENGTH, label: "Notes" }, value, errors);
  }

  checkOptionalUrl(body, "productUrl", "Product link", value, errors);
  checkOptionalUrl(body, "imageUrl", "Image link", value, errors);

  if (isSent(body, "storeName")) {
    if (body.storeName === null || body.storeName === "") value.storeName = null;
    else checkText(body, "storeName", { max: 80, label: "Store name" }, value, errors);
  }

  if (isSent(body, "isGroupGift")) {
    if (typeof body.isGroupGift !== "boolean") errors.isGroupGift = "isGroupGift must be true or false.";
    else value.isGroupGift = body.isGroupGift;
  }

  // This only sees fields in the request. On update the controller must also check the stored gift:
  // - isGroupGift: true sent without price → the stored priceHalalas must not be null.
  // - price: null sent without isGroupGift → the stored isGroupGift must not be true.
  if (value.isGroupGift === true && value.priceHalalas === null && !errors.price) {
    errors.price = "Group gifts need a price.";
  }

  return { value, errors };
}

/** Product link for POST /api/products/preview (FR-O2, NFR-8: https only). */
export function validateProductUrl(body = {}) {
  const errors = {};
  const raw = typeof body.productUrl === "string" ? body.productUrl.trim() : "";

  if (!raw) errors.productUrl = "Product link is required.";
  else if (!isValidUrl(raw, ["https:"])) errors.productUrl = "Product link must be a valid https URL.";

  return { value: errors.productUrl ? {} : { url: raw }, errors };
}
