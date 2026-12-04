import { Router } from "express";
import { requireAdmin } from "../requireAdmin.js";
import { listAdminUsers } from "../listAdminUsers.js";
import { getAdminUserDetails } from "../getAdminUserDetails.js";

const adminRoutes = Router();

// Only active admins can access these routes.
adminRoutes.use(requireAdmin);

// Get the list of users.
adminRoutes.get("/users", async (req, res) => {
  const users = await listAdminUsers(req.query);
  return res.json({ success: true, data: users });
});

// Get details for one user.
adminRoutes.get("/users/:id", async (req, res) => {
  const user = await getAdminUserDetails(req.params.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found",
    });
  }

  return res.json({ success: true, data: user });
});

export default adminRoutes;
