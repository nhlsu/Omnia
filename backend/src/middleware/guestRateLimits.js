import rateLimit from "express-rate-limit";

// What the guest receives when the limit is reached: 429 + a message, same JSON shape as our errors
function limitReached(message) {
  return (req, res) => {
    res.status(429).json({ success: false, message });
  };
}

// STEP 1: reservation code lookup and cancel (G5, W16).
// Stops someone from guessing other guests' 6-character codes.
export const reservationCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes, in milliseconds
  limit: 10,                // at most 10 attempts per IP in that window
  standardHeaders: "draft-8",      // tells the browser how many tries are left
  legacyHeaders: false,
  handler: limitReached("Too many code attempts. Please try again in 15 minutes."),
});

// STEP 2: guest actions that save data (reserve, pledge, note, report). Stops spam.
export const guestWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: limitReached("Too many requests. Please try again later."),
});