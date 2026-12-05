import { sendEmail } from "../services/emailService.js";

// G4: the text of the reservation email (code + cancel link). Nothing is sent here,
// so tests can check the text without sending a real email.
export function buildReservationEmail({ code, registryId, giftName, wishlistName }) {
  // the website address: localhost on your computer, the live URL when deployed
  const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, "");

  // W16 reads ?code= and fills the box, so the guest can cancel in one click
  const cancelLink = `${clientOrigin}/wishlist/${encodeURIComponent(registryId)}/manage?code=${code}`;

  const text = [
    `You reserved "${giftName}" from ${wishlistName}.`,
    "",
    `Your reservation code: ${code}`,
    "",
    "Changed your mind? Open this link to cancel:",
    cancelLink,
    "",
    "Keep this email. The wishlist owner never sees your email address.",
  ].join("\n");

  return { subject: "Your Omnia reservation code", text };
}

// Build the email and send it with Raghad's shared email service
export async function sendReservationEmail({ to, ...details }) {
  const { subject, text } = buildReservationEmail(details);
  await sendEmail({ to, subject, text });
}