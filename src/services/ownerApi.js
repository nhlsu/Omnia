import { apiRequest } from "./apiClient.js";

async function request(path, options = {}) {
  const response = await apiRequest(path, options);
  return response?.data;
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
export function fetchOccasionTypes() {
  return request("/occasion-types");
}

export function createRegistry(registry) {
  return request("/registries", { method: "POST", body: registry });
}