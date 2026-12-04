import { toAdminUserListItem } from "./adminUserListItem.js";

export function toAdminUserDetails(user, registryCount, giftCount) {
  return {
    ...toAdminUserListItem(user, registryCount),
    joinedAt: user.createdAt || user.joinedAt || null,
    role: user.role,
    gifts: giftCount,
    suspensionReason: user.suspensionReason ?? null,
  };
}