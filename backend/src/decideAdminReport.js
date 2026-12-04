import mongoose from "mongoose";
import { parseAdminReportDecision } from "./adminReportDecisionInput.js";

export class AdminReportConflictError extends Error {}

function recordFilter(id) {
  const key = String(id);
  const mongoIds = [key];

  if (mongoose.isObjectIdOrHexString(key)) {
    mongoIds.push(new mongoose.Types.ObjectId(key));
  }

  return {
    $or: [
      { id: key },
      { id: null, _id: { $in: mongoIds } },
    ],
  };
}

export async function decideAdminReport(reportId, input, adminId) {
  const { decision, action, decisionNote } = parseAdminReportDecision(input);
  const db = mongoose.connection;
  const reports = db.collection("reports");

  return db.transaction(async (session) => {
    const report = await reports.findOne(recordFilter(reportId), { session });
    if (!report) return null;

    if (["resolved", "dismissed"].includes(report.status)) {
      throw new AdminReportConflictError("This report is already closed.");
    }

    const now = new Date();
    const review = {
      status: decision,
      action,
      decisionNote,
      reviewedBy: adminId,
      reviewedAt: now,
      updatedAt: now,
    };

    const isGift = Boolean(report.giftId) ||
      report.type === "gift" || report.targetType === "gift";

    if (action === "hide") {
      const registryId = report.registryId ??
        (report.targetType === "registry" ? report.targetId : null);

      if (isGift || registryId == null) {
        throw new AdminReportConflictError("This report cannot hide a wishlist.");
      }

      const result = await db.collection("registries").updateOne(
        recordFilter(registryId),
        { $set: { isHidden: true, hiddenReason: decisionNote, updatedAt: now } },
        { session }
      );

      if (result.matchedCount === 0) {
        throw new AdminReportConflictError("Wishlist not found.");
      }
    }

    if (action === "remove") {
      const giftId = report.giftId ??
        (report.targetType === "gift" ? report.targetId : null);

      if (!isGift || giftId == null) {
        throw new AdminReportConflictError("This report cannot remove a gift.");
      }

      const gifts = db.collection("gifts");
      const gift = await gifts.findOne(recordFilter(giftId), { session });

      if (!gift) {
        throw new AdminReportConflictError("Gift not found.");
      }

      if (gift.name) review.reportedContent = gift.name;

      const storedId = gift.id ?? gift._id;
      const related = { giftId: { $in: [storedId, String(storedId)] } };

      for (const name of ["reservations", "contributions", "notes"]) {
        await db.collection(name).deleteMany(related, { session });
      }

      await gifts.deleteOne({ _id: gift._id }, { session });
    }

    await reports.updateOne({ _id: report._id }, { $set: review }, { session });

    return { id: String(report.id ?? report._id), ...review };
  });
}