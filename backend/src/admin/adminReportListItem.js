export function toAdminReportListItem(report, gift, registry) {
  const isGift = Boolean(report.giftId) ||
    report.type === "gift" ||
    report.targetType === "gift";

  const contentName = isGift ? gift?.name : registry?.name;
  const closed = ["resolved", "dismissed"].includes(report.status);

  return {
    id: String(report.id ?? report._id),
    reportedContent: contentName || report.reportedContent || "Content no longer available",
    type: isGift ? "Gift item" : "Wishlist",
    reason: report.reason,
    createdAt: report.createdAt,
    status: closed ? "Closed" : "Open",
  };
}