export function requireAdmin(req, res, next) {
  const user = req.user;

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Login required",
    });
  }

  if (user.role !== "admin" || user.status !== "active") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }

  next();
}
