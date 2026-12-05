import mongoose from "mongoose";
import SupportedStore from "../models/SupportedStore.js";
import OccasionType from "../models/OccasionType.js";
import { listAdminReports } from "./listAdminReports.js";

export async function getAdminDashboard() {
  const db = mongoose.connection;
  const openFilter = { status: { $nin: ["resolved", "dismissed"] } };

  const [
    users,
    wishlists,
    giftItems,
    openReports,
    activeStores,
    activeOccasionTypes,
    recentReports,
  ] = await Promise.all([
    db.collection("users").countDocuments({}),
    db.collection("registries").countDocuments({}),
    db.collection("gifts").countDocuments({}),
    db.collection("reports").countDocuments(openFilter),
    SupportedStore.countDocuments({ isActive: true }),
    OccasionType.countDocuments({ isActive: true }),
    listAdminReports("Open", 3),
  ]);

  return {
    counts: { users, wishlists, giftItems, openReports, activeStores, activeOccasionTypes },
    recentReports,
  };
}