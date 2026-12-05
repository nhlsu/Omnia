// Where the backend runs (same rule as src/services/apiClient.js):
// - VITE_API_URL if it is set
// - live site (npm run build): "" -> same website, e.g. fetch("/api/public/...")
// - your computer (npm run dev): http://localhost:5000
// VITE_ variables are public, so only the URL goes here, never secrets.
const API_URL = (
  import.meta.env?.VITE_API_URL?.trim() ||
  (import.meta.env?.PROD ? "" : "http://localhost:5000")
).replace(/\/+$/, "");

// Send a request to our backend and return its JSON.
// Throws an Error (like Phase 4 functions did) so pages can keep using try / catch.
export async function apiRequest(path, options = {}) {
  let response;

  // STEP 1: send the request. If the server is off or there's no internet, fetch itself throws
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || "GET",
      headers: { "Content-Type": "application/json", ...options.headers },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }

  // STEP 2: read the JSON answer (an empty object if the answer isn't JSON)
  const result = await response.json().catch(() => ({}));

  // STEP 3: response.ok is false for 400, 404, 409, 429, 500...
  if (!response.ok) {
    const error = new Error(result.message || "Something went wrong. Please try again.");
    error.status = response.status;      // e.g. 404 -> show W12b, 409 -> "Someone just reserved this gift"
    error.errors = result.errors || {};     // field errors -> shown under each input
    throw error;
  }

  return result;
}

// Make an id safe to put inside a URL path (e.g. "a/b" can't break the route)
function idPart(value) {
  return encodeURIComponent(value);
}

// W12: the wishlist, its occasion name, the owner's first name, and its gifts with their status (G1, G3)
export async function getGuestWishlist(registryId) {
  const result = await apiRequest(`/api/public/registries/${idPart(registryId)}`);
  return result.data;
}

// W13: one gift's details (G2)
export async function getGiftDetails(giftId) {
  const result = await apiRequest(`/api/public/gifts/${idPart(giftId)}`);
  return result.data;
}

// W14: reserve a gift. reservationData = { displayName, email, units, isAnonymous } (G4)
export async function reserveGift(giftId, reservationData) {
  const result = await apiRequest(`/api/public/gifts/${idPart(giftId)}/reservations`, {
    method: "POST",
    body: reservationData,
  });
  return result.data;
}

// W16: find a reservation by its code. POST keeps the code out of the URL and server logs (G5)
export async function findReservationByCode(registryId, code) {
  const result = await apiRequest(`/api/public/registries/${idPart(registryId)}/reservations/lookup`, {
    method: "POST",
    body: { code },
  });
  return result.data;
}

// W16: cancel. The code is the proof that this reservation is yours (an id alone is not enough)
export async function cancelReservation(registryId, code) {
  const result = await apiRequest(`/api/public/registries/${idPart(registryId)}/reservations/cancel`, {
    method: "POST",
    body: { code },
  });
  return result.data;
}

// The secret contributor tokens this browser received after pledging: { giftId: token }.
// A NEW key, so old Phase 4 contribution ids are never sent as tokens.
const CONTRIBUTOR_TOKENS_KEY = "omnia_contributor_tokens";

function readContributorTokens() {
  return JSON.parse(localStorage.getItem(CONTRIBUTOR_TOKENS_KEY) || "{}");
}

// The token for one gift, or null if this guest hasn't pledged to it on this browser
export function getMyContributorToken(giftId) {
  return readContributorTokens()[giftId] || null;
}

function rememberContributorToken(giftId, token) {
  const tokens = readContributorTokens();
  tokens[giftId] = token;
  localStorage.setItem(CONTRIBUTOR_TOKENS_KEY, JSON.stringify(tokens));
}

// Notes requests send the token in a header (GET requests can't have a body)
function contributorHeaders(giftId) {
  return { "X-Contributor-Token": getMyContributorToken(giftId) || "" };
}

// W17: who pledged to this group gift (safe fields only, no emails) (G6, G8)
export async function getGiftContributors(giftId) {
  const result = await apiRequest(`/api/public/gifts/${idPart(giftId)}/contributions`);
  return result.data;
}

// W17: pledge to a group gift. contributionData = { displayName, amount, isAnonymous }.
// The server answers with a secret contributorToken, saved here for W18.
export async function addContribution(giftId, contributionData) {
  const result = await apiRequest(`/api/public/gifts/${idPart(giftId)}/contributions`, {
    method: "POST",
    body: contributionData,
  });
  rememberContributorToken(giftId, result.data.contributorToken);
  return result.data;
}

// W18: read the notes. Only contributors can (the server checks the token) (G7)
export async function getGiftNotes(giftId) {
  const result = await apiRequest(`/api/public/gifts/${idPart(giftId)}/notes`, {
    headers: contributorHeaders(giftId),
  });
  return result.data;
}

// W18: post a note. The author name comes from the pledge on the server
export async function addNote(giftId, text) {
  const result = await apiRequest(`/api/public/gifts/${idPart(giftId)}/notes`, {
    method: "POST",
    headers: contributorHeaders(giftId),
    body: { text },
  });
  return result.data;
}

// W19: report a public wishlist or a gift. reportData = { reason, details, giftId }
export async function submitReport(registryId, reportData) {
  const result = await apiRequest(`/api/public/registries/${idPart(registryId)}/reports`, {
    method: "POST",
    body: reportData,
  });
  return result.data;
}