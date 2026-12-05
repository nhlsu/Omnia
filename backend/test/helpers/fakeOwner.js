// TEMPORARY stand-in for real login until the auth section is merged.
// It sets req.user the way the session middleware will, so the routes don't change later.
// Owner id comes from the X-Owner-Id header, or FAKE_OWNER_ID in backend/.env.
// It is switched off in production.

export default function fakeOwner(req, res, next) {
  if (process.env.NODE_ENV === "production") {
    return res.status(401).json({ success: false, data: null, message: "Login required." });
  }

  const ownerId = req.get("X-Owner-Id") || process.env.FAKE_OWNER_ID;

  if (!ownerId) {
    return res.status(401).json({ success: false, data: null, message: "Login required." });
  }

  req.user = { id: ownerId, role: "owner", status: "active" };
  next();
}
