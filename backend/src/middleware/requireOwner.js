import { sendError } from "../utils/apiResponse.js";

export function requireOwner(req, res, next) {
  if (req.user?.role !== "owner") {
    return sendError(res, 403, "Owner access required");
  }

  next();
}
