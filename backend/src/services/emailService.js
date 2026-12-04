
import nodemailer from "nodemailer";

const EMAIL_PATTERN =
  /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

// Retrieve and validate email configuration
function getEmailConfig() {
  const mode = (
    process.env.EMAIL_MODE || "smtp"
  ).trim().toLowerCase();

  if (!["smtp", "test"].includes(mode)) {
    throw new Error("Invalid EMAIL_MODE configuration.");
  }

  // Never allow simulated email delivery in production
  if (
    process.env.NODE_ENV === "production" &&
    mode === "test"
  ) {
    throw new Error(
      "Test email mode is not allowed in production."
    );
  }

  // Offline email configuration
  if (mode === "test") {
    return {
      mode,
      from: "omnia@example.com",
      transportOptions: {
        jsonTransport: true,
      },
    };
  }

  // Real SMTP configuration
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM?.trim();

  if (!host || !user || !pass || !from) {
    throw new Error("SMTP configuration is incomplete.");
  }

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("Invalid SMTP port.");
  }

  if (!EMAIL_PATTERN.test(from)) {
    throw new Error("Invalid sender email address.");
  }

  const secure = port === 465;

  return {
    mode,
    from,
    transportOptions: {
      host,
      port,
      secure,
      requireTLS: !secure,

      auth: {
        user,
        pass,
      },

      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,

      logger: false,
      debug: false,
      disableFileAccess: true,
      disableUrlAccess: true,
    },
  };
}

// Validate and send an email
export async function sendEmail({ to, subject, text }) {
  const recipient =
    typeof to === "string" ? to.trim() : "";

  // Validate recipient
  if (!EMAIL_PATTERN.test(recipient)) {
    throw new Error("A valid recipient email is required.");
  }

  // Validate subject
  if (
    typeof subject !== "string" ||
    !subject.trim() ||
    /[\r\n]/.test(subject)
  ) {
    throw new Error("A valid email subject is required.");
  }

  // Validate email body
  if (
    typeof text !== "string" ||
    !text.trim()
  ) {
    throw new Error("Email content is required.");
  }

  // Retrieve email configuration
  const config = getEmailConfig();

  // Create the email transporter
  const transporter = nodemailer.createTransport(
    config.transportOptions
  );

  // Generate or send the email
  try {
    const result = await transporter.sendMail({
      from: {
        name: "Omnia",
        address: config.from,
      },
      to: recipient,
      subject: subject.trim(),
      text,
    });

    // Return generated message for offline testing
    if (config.mode === "test") {
      return {
        mode: "test",
        sent: false,
        messageId: result.messageId,
        message: JSON.parse(result.message),
      };
    }

    // Confirm that the SMTP server accepted the recipient
    if (!result.accepted?.length) {
      throw new Error("Recipient was not accepted.");
    }

    return {
      mode: "smtp",
      sent: true,
      messageId: result.messageId,
    };

  } catch (error) {
    // Do not expose email contents or SMTP credentials
    throw new Error("Unable to send email.");
  }
}
