// Where the backend runs. Locally: localhost:5000. In Phase 6 we set VITE_API_URL to the live URL.
// VITE_ variables are public, so only the URL goes here, never secrets.
const API_URL = import.meta.env?.VITE_API_URL || "http://localhost:5000";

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