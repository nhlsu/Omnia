import crypto from "node:crypto";

// Easy-to-read characters (no I, O, 0, 1), same as Phase 4
const CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

// STEP 1: make a 6-character reservation code like "K7Q2MZ" (G4).
// crypto.randomInt is secure random, unlike Math.random.
// Uniqueness is checked by the "unique" index on Reservation.code.
export function generateReservationCode() {
  let code = "";

  for (let i = 0; i < CODE_LENGTH; i++) {
    const randomIndex = crypto.randomInt(CODE_CHARACTERS.length);
    code += CODE_CHARACTERS[randomIndex];
  }

  return code;
}

// STEP 2: make a long secret token (64 hex characters).
// The guest keeps it in their browser; it proves "I pledged to this gift" (G7).
export function createSecretToken() {
  return crypto.randomBytes(32).toString("hex");
}

// STEP 3: hash the token. The database only stores the hash, never the token itself.
export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// STEP 4: convert SAR to halalas (75.50 -> 7550). Returns null if the amount is not valid.
export function sarToHalalas(amount) {
  const sar = Number(amount);

  // must be a real number above 0
  if (!Number.isFinite(sar) || sar <= 0) {
    return null;
  }

  // at most 2 decimals: 12.345 is not a valid SAR amount
  const halalas = Math.round(sar * 100);
  if (Math.abs(sar * 100 - halalas) > 0.000001) {
    return null;
  }

  return halalas;
}

// STEP 5: convert halalas back to SAR for responses (7550 -> 75.5)
export function halalasToSar(halalas) {
  return halalas / 100;
}