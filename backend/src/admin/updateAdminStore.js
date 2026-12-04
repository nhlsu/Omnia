import SupportedStore from "../models/SupportedStore.js";
import { AdminStoreInputError, parseAdminStoreInput } from "./adminStoreInput.js";
import { AdminStoreConflictError } from "./addAdminStore.js";

export async function updateAdminStore(storeId, changes) {
  const allowedFields = ["name", "domain", "isActive"];
  const fields = Object.keys(changes ?? {});

  if (fields.length === 0 || fields.some((field) => !allowedFields.includes(field))) {
    throw new AdminStoreInputError("Send a store name, domain or active status.");
  }

  const store = await SupportedStore.findById(storeId).lean();
  if (!store) return null;

  const validated = parseAdminStoreInput({ ...store, ...changes });
  const update = {};
  for (const field of fields) {
    update[field] = validated[field];
  }

  try {
    const updated = await SupportedStore.findByIdAndUpdate(
      storeId,
      { $set: update },
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!updated) return null;

    return {
      id: updated._id,
      name: updated.name,
      domain: updated.domain,
      isActive: updated.isActive,
    };
  } catch (error) {
    if (error.code === 11000) {
      throw new AdminStoreConflictError("This store name or domain already exists.");
    }

    throw error;
  }
}