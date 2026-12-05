import mongoose from "mongoose";
import { toAdminReportDetails } from "./adminReportDetails.js";

async function findById(collectionName, id, projection) {
  if (id == null || id === "") return null;

  const key = String(id);
  const mongoIds = [key];

  if (mongoose.isObjectIdOrHexString(key)) {
    mongoIds.push(new mongoose.Types.ObjectId(key));
  }

  return mongoose.connection.collection(collectionName).findOne(
    {
      $or: [
        { id: key },
        { id: null, _id: { $in: mongoIds } },
      ],
    },
    { projection }
  );
}

export async function getAdminReportDetails(reportId) {
  const report = await findById("reports", reportId, {
    id: 1, registryId: 1, giftId: 1, targetType: 1, targetId: 1,
    type: 1, reason: 1, details: 1, status: 1, reportedContent: 1,
    reporter: 1, createdAt: 1, action: 1, decisionNote: 1,
    reviewedBy: 1, reviewedAt: 1,
  });

  if (!report) return null;

  const giftId = report.giftId ||
    (report.targetType === "gift" ? report.targetId : null);
  const gift = await findById("gifts", giftId, {
    name: 1, registryId: 1, priceHalalas: 1,
  });

  const registryId = report.registryId ?? gift?.registryId ??
    (report.targetType === "registry" ? report.targetId : null);
  const registry = await findById("registries", registryId, {
    name: 1, ownerId: 1, visibility: 1, isHidden: 1,
  });

  return {
    ...toAdminReportDetails(report, gift, registry),
    giftId: giftId == null ? null : String(giftId),
    registryId: registryId == null ? null : String(registryId),
    priceHalalas: gift?.priceHalalas ?? null,
    visibility: registry?.visibility ?? null,
    isHidden: registry?.isHidden ?? false,
  };
}
