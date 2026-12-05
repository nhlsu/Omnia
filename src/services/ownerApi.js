// Temporary owner API calls until the shared src/services/api.js exists.
 // request(path, options)
//   - fetch("/api" + path, ...) so the Vite proxy forwards it to the backend
//   - always send credentials: "include"
//   - when there is a body: method from options, JSON.stringify the body,
//     and the "Content-Type": "application/json" header
//   - read the JSON answer
//     and attach json.errors to it (hint: const error = new Error(...); error.errors = ...)
//   - otherwise return json.data
async function request(path, options = {}) {
  const init = { method: options.method || "GET", credentials: "include" };

  if (options.body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(options.body);
  }

  const res = await fetch("/api" + path, init);
  const json = await res.json().catch(() => null);

  if (!res.ok || !json || json.success === false) {
    const error = new Error(json?.message || "Something went wrong. Please try again.");
    error.status = res.status;
    error.errors = json?.errors || {};
    throw error;
  }

  return json.data;
}
// W4: GET /registries
export function fetchMyRegistries() {
  return request("/registries");
}

export function fetchRegistry(registryId) {
  return request(`/registries/${registryId}`);
}
export function previewProduct(productUrl) {
  return request("/products/preview", { method: "POST", body: { productUrl } });
}

export function addGift(registryId, gift) {
  return request(`/registries/${registryId}/gifts`, { method: "POST", body: gift });
}

export function updateGift(registryId, giftId, changes) {
  return request(`/registries/${registryId}/gifts/${giftId}`, { method: "PATCH", body: changes });
}

export function deleteGift(registryId, giftId) {
  return request(`/registries/${registryId}/gifts/${giftId}`, { method: "DELETE" });
}
export function updateRegistry(registryId, changes) {
  return request(`/registries/${registryId}`, { method: "PATCH", body: changes });
}
export function fetchShareLink(registryId) {
  return request(`/registries/${registryId}/share`);
}
