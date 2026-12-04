export function toAdminUserListItem(user, registryCount) {
  return {
    id: String(user.id ?? user._id),
    name: user.name,
    email: user.email,
    status: user.status,
    registries: registryCount,
  };
}
