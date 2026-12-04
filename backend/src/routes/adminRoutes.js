import { Router } from "express";
import { requireAdmin } from "../admin/requireAdmin.js";
import { AdminUserQueryError } from "../admin/adminUserListQuery.js";
import { listAdminUsers } from "../admin/listAdminUsers.js";
import { getAdminUserDetails } from "../admin/getAdminUserDetails.js";
import { AdminUserStatusInputError } from "../admin/adminUserStatusInput.js";
import {
  AdminSuspensionError,
  updateAdminUserStatus,
} from "../admin/updateAdminUserStatus.js";
import { AdminReportFilterError, listAdminReports } from "../admin/listAdminReports.js";
import { getAdminReportDetails } from "../admin/getAdminReportDetails.js";
import { AdminReportDecisionInputError } from "../admin/adminReportDecisionInput.js";
import {
  AdminReportConflictError,
  decideAdminReport,
} from "../admin/decideAdminReport.js";
import { restoreAdminRegistry } from "../admin/restoreAdminRegistry.js";
import { AdminStoreInputError } from "../admin/adminStoreInput.js";
import { addAdminStore, AdminStoreConflictError } from "../admin/addAdminStore.js";
import SupportedStore from "../models/SupportedStore.js";
import { updateAdminStore } from "../admin/updateAdminStore.js";
import { AdminOccasionTypeInputError } from "../admin/adminOccasionTypeInput.js";
import {
  addAdminOccasionType,
  AdminOccasionTypeConflictError,
} from "../admin/addAdminOccasionType.js";
import OccasionType from "../models/OccasionType.js";
import { updateAdminOccasionType } from "../admin/updateAdminOccasionType.js";
import { getAdminDashboard } from "../admin/getAdminDashboard.js";


const adminRoutes = Router();

// Only active admins can access these routes.
adminRoutes.use(requireAdmin);
// Get dashboard counts and the three newest open reports.
adminRoutes.get("/dashboard", async (req, res, next) => {
  try {
    const dashboard = await getAdminDashboard();
    return res.json({ success: true, data: dashboard });
  } catch (error) {
    return next(error);
  }
});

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

// List all supported stores for the admin settings page.
adminRoutes.get("/stores", async (req, res, next) => {
  try {
    const stores = await SupportedStore.find(
      {},
      { name: 1, domain: 1, isActive: 1 }
    )
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 })
      .lean();

    const data = stores.map((store) => ({
      id: store._id,
      name: store.name,
      domain: store.domain,
      isActive: store.isActive,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

// Add a supported store.
adminRoutes.post("/stores", async (req, res, next) => {
  try {
    const store = await addAdminStore(req.body);
    return res.status(201).json({ success: true, data: store });
  } catch (error) {
    if (error instanceof AdminStoreInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminStoreConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// Update a supported store or change its active status.
adminRoutes.patch("/stores/:id", async (req, res, next) => {
  try {
    const store = await updateAdminStore(req.params.id, req.body);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    return res.json({ success: true, data: store });
  } catch (error) {
    if (error instanceof AdminStoreInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminStoreConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// List occasion types with the number of wishlists using each type.
adminRoutes.get("/occasion-types", async (req, res, next) => {
  try {
    const registries = OccasionType.db.collection("registries");

    const [occasions, counts] = await Promise.all([
      OccasionType.find({}, { name: 1, isActive: 1 })
        .collation({ locale: "en", strength: 2 })
        .sort({ name: 1 })
        .lean(),
      registries.aggregate([
        { $group: { _id: "$occasionTypeId", count: { $sum: 1 } } },
      ]).toArray(),
    ]);

    const countsById = new Map(counts.map((item) => [item._id, item.count]));

    const data = occasions.map((occasion) => ({
      id: occasion._id,
      name: occasion.name,
      isActive: occasion.isActive,
      wishlistCount: countsById.get(occasion._id) ?? 0,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

// Add an occasion type.
adminRoutes.post("/occasion-types", async (req, res, next) => {
  try {
    const occasion = await addAdminOccasionType(req.body);
    return res.status(201).json({ success: true, data: occasion });
  } catch (error) {
    if (error instanceof AdminOccasionTypeInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminOccasionTypeConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});

// Rename an occasion type or change its active status.
adminRoutes.patch("/occasion-types/:id", async (req, res, next) => {
  try {
    const occasion = await updateAdminOccasionType(req.params.id, req.body);

    if (!occasion) {
      return res.status(404).json({
        success: false,
        message: "Occasion type not found",
      });
    }

    return res.json({ success: true, data: occasion });
  } catch (error) {
    if (error instanceof AdminOccasionTypeInputError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error instanceof AdminOccasionTypeConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }

    return next(error);
  }
});



export default adminRoutes;
