
import { User } from "../models/User.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

// Retrieve the currently authenticated user's details
export async function getCurrentUser(req, res, next) {
  try {
    // 1. Check the authenticated user
    const userId = req.user?.id;

    if (!userId) {
      return sendError(res, 401, "Login required");
    }

    // 2. Retrieve safe account information
    const user = await User.findById(userId)
      .select("_id name email role status createdAt")
      .lean();

    // 3. Reject nonexistent accounts
    if (!user) {
      return sendError(res, 401, "Login required");
    }

    // 4. Reject suspended accounts
    if (user.status !== "active") {
      return sendError(
        res,
        403,
        "Your account is suspended. Contact support."
      );
    }

    // 5. Return safe account information
    return sendSuccess(
      res,
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          createdAt: user.createdAt,
        },
      },
      "Current user retrieved",
      200
    );

  } catch (error) {
    return next(error);
  }
}
