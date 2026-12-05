import SupportedStore from "../models/SupportedStore.js";
import { parseAdminStoreInput } from "./adminStoreInput.js";

export class AdminStoreConflictError extends Error {}

export async function addAdminStore(input) {
  const fields = parseAdminStoreInput({ ...input, isActive: true });

  try {
    const store = await SupportedStore.create(fields);

    return {
      id: store._id,
      name: store.name,
      domain: store.domain,
      isActive: store.isActive,
    };
  } catch (error) {
    if (error.code === 11000) {
      throw new AdminStoreConflictError(
        "This store name or domain already exists."
      );
    }

    throw error;
  }
}
