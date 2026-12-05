import { toAdminReportListItem } from "./adminReportListItem.js";

export function toAdminReportDetails(report, gift, registry) {
  const item = toAdminReportListItem(report, gift, registry);

  return {
    ...item,
    details: report.details ?? "",
    reporter: report.reporter || "Guest",
    decision: item.status === "Closed" ? report.status : null,
    action: report.action ?? "none",
    decisionNote: report.decisionNote ?? "",
    reviewedBy: report.reviewedBy ?? null,
    reviewedAt: report.reviewedAt ?? null,
  };
}