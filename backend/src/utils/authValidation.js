
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD_BYTES = 72;

// Validate and normalize login input
export function validateLoginInput(input) {
  const errors = {};

  const email =
    typeof input?.email === "string"
      ? input.email.trim().toLowerCase()
      : "";

  const password =
    typeof input?.password === "string"
      ? input.password
      : "";

  // Validate email
  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Please enter a valid email.";
  }

  // Validate password
  if (!password) {
    errors.password = "Password is required.";
  } else if (
    Buffer.byteLength(password, "utf8") >
    MAX_PASSWORD_BYTES
  ) {
    errors.password = "Password exceeds 72 bytes.";
  }

  // Return validation errors if any exist
  if (Object.keys(errors).length > 0) {
    return {
      data: null,
      errors,
    };
  }

  // Return validated login input
  return {
    data: {
      email: email,
      password: password,
    },
    errors: {},
  };
}
