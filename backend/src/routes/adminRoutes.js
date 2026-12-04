import { Router } from "express";
import { requireAdmin } from "../requireAdmin.js";
import { AdminUserQueryError } from "../adminUserListQuery.js";
import { listAdminUsers } from "../listAdminUsers.js";
import { getAdminUserDetails } from "../getAdminUserDetails.js";
import { AdminUserStatusInputError } from "../adminUserStatusInput.js";
import {
  AdminSuspensionError,
  updateAdminUserStatus,
} from "../updateAdminUserStatus.js";
import { AdminReportFilterError, listAdminReports } from "../listAdminReports.js";
import { getAdminReportDetails } from "../getAdminReportDetails.js";
import { AdminReportDecisionInputError } from "../adminReportDecisionInput.js";
import {
  AdminReportConflictError,
  decideAdminReport,
} from "../decideAdminReport.js";
import { restoreAdminRegistry } from "../restoreAdminRegistry.js";


const adminRoutes = Router();

// Only active admins can access these routes.
adminRoutes.use(requireAdmin);

// Get the list of users.
adminRoutes.get("/users", async (req, res, next) => {
  try {
    const users = await listAdminUsers(req.query);
    return res.json({ success: true, data: users });
  } catch (error) {
    if (error instanceof AdminUserQueryError) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  }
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

// Suspend or reactivate a user account.
adminRoutes.patch("/users/:id/status", async (req, res, next) => {
  try {
    const user = await updateAdminUserStatus(req.params.id, req.body);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.json({ success: true, data: user });
  } catch (error) {
    if (error instanceof AdminUserStatusInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminSuspensionError) {
      return res.status(403).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// List reports for the selected admin tab.
adminRoutes.get("/reports", async (req, res, next) => {
  try {
    const reports = await listAdminReports(req.query.filter);
    return res.json({ success: true, data: reports });
  } catch (error) {
    if (error instanceof AdminReportFilterError) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  }
});

// Get details for one report.
adminRoutes.get("/reports/:id", async (req, res, next) => {
  try {
    const report = await getAdminReportDetails(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    return res.json({ success: true, data: report });
  } catch (error) {
    return next(error);
  }
});

// Resolve or dismiss a report.
adminRoutes.patch("/reports/:id/decision", async (req, res, next) => {
  try {
    const report = await decideAdminReport(req.params.id, req.body, req.user.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    return res.json({ success: true, data: report });
  } catch (error) {
    if (error instanceof AdminReportDecisionInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminReportConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// Restore a hidden wishlist.
adminRoutes.patch("/registries/:id/restore", async (req, res, next) => {
  try {
    const registry = await restoreAdminRegistry(req.params.id);

    if (!registry) {
      return res.status(404).json({
        success: false,
        message: "Wishlist not found",
      });
    }

    return res.json({ success: true, data: registry });
  } catch (error) {
    return next(error);
  }
});



export default adminRoutes;
