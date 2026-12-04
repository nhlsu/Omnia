import { Router } from "express";
import { requireAdmin } from "../requireAdmin.js";
import { listAdminUsers } from "../listAdminUsers.js";
import { getAdminUserDetails } from "../getAdminUserDetails.js";

const adminRoutes = Router();

adminRoutes.use(requireAdmin);

adminRoutes.get("/users", async (req, res) => {
  const users = await listAdminUsers(req.query);
  res.json({ success: true, data: users });
});

export default adminRoutes;
