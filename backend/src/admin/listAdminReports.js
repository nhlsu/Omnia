import mongoose from "mongoose";
import { toAdminReportListItem } from "./adminReportListItem.js";

export class AdminReportFilterError extends Error {}

async function loadNames(collectionName, ids) {
  const keys = [...new Set(ids.filter((id) => id != null).map(String))];
  if (keys.length === 0) return new Map();

  const objectIds = keys
    .filter((key) => mongoose.isObjectIdOrHexString(key))
    .map((key) => new mongoose.Types.ObjectId(key));

  const items = await mongoose.connection.collection(collectionName).find(
    {
      $or: [
        { id: { $in: keys } },
        { id: null, _id: { $in: [...keys, ...objectIds] } },
      ],
    },
    { projection: { id: 1, name: 1 } }
  ).toArray();

  return new Map(items.map((item) => [String(item.id ?? item._id), item]));
}

export async function listAdminReports(filter = "Open", limit) {
  if (filter !== "Open" && filter !== "Closed") {
    throw new AdminReportFilterError("Report filter must be Open or Closed.");
  }

  const closedStatuses = ["resolved", "dismissed"];
  const status = filter === "Closed"
    ? { $in: closedStatuses }
    : { $nin: closedStatuses };

  const query = mongoose.connection.collection("reports")
    .find({ status }, {
      projection: {
        id: 1, giftId: 1, registryId: 1, targetType: 1, targetId: 1,
        type: 1, status: 1, reportedContent: 1, reason: 1, createdAt: 1,
      },
    })
    .sort({ createdAt: -1, _id: -1 });

if (limit !== undefined) query.limit(limit);
const reports = await query.toArray();
  const targets = reports.map((report) => ({
    report,
    giftId: report.giftId || (report.targetType === "gift" ? report.targetId : null),
    registryId: report.registryId || (report.targetType === "registry" ? report.targetId : null),
  }));

  const [gifts, registries] = await Promise.all([
    loadNames("gifts", targets.map((target) => target.giftId)),
    loadNames("registries", targets.map((target) => target.registryId)),
  ]);

  return targets.map(({ report, giftId, registryId }) =>
    toAdminReportListItem(
      report,
      giftId == null ? undefined : gifts.get(String(giftId)),
      registryId == null ? undefined : registries.get(String(registryId))
    )
  );
}
