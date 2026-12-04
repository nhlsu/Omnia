const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPORT_REASONS = ["inappropriate", "spam", "other"];
const NAME_MAX_LENGTH = 60;

// Request bodies can contain anything (numbers, objects...). Only real strings are trimmed.
function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

// Check the reserve form (G4). Returns { errors, data }: errors is empty when everything is valid.
export function validateReservationInput(body) {
  const errors = {};

  // STEP 1: clean every field first
  const displayName = cleanText(body?.displayName);
  const email = cleanText(body?.email).toLowerCase();
  const units = body?.units === undefined ? 1 : Number(body.units);

  // STEP 2: name is required, at most 60 characters
  if (!displayName) {
    errors.displayName = "Please enter your name.";
  } else if (displayName.length > NAME_MAX_LENGTH) {
    errors.displayName = "Name must be 60 characters or fewer.";
  }

  // STEP 3: email must look like an email
  if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Please enter a valid email address.";
  }

  // STEP 4: units must be a whole number, at least 1
  if (!Number.isInteger(units) || units < 1) {
    errors.units = "Please choose at least 1 unit.";
  }

  // STEP 5: return the errors and the cleaned data. isAnonymous is true ONLY if true was sent
  return {
    errors,
    data: { displayName, email, units, isAnonymous: body?.isAnonymous === true },
  };
}

// Check the report form (W19). registryId comes from the URL, not from the body.
export function validateReportInput(body) {
  const errors = {};

  // STEP 1: clean every field. giftId is null when the whole wishlist is reported
  const reason = cleanText(body?.reason);
  const details = cleanText(body?.details);
  const giftId = cleanText(body?.giftId) || null;

  // STEP 2: the reason must be one of the three allowed ones
  if (!REPORT_REASONS.includes(reason)) {
    errors.reason = "Please select a reason.";
  }

  // STEP 3: details are optional, at most 300 characters
  if (details.length > 300) {
    errors.details = "Details must be 300 characters or fewer.";
  }

  return { errors, data: { reason, details, giftId } };
}