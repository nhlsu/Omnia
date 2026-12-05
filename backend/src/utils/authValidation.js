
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

// Validate and normalize registration input
export function validateRegistrationInput(input) {
  const errors = {};

  // 1. Extract and normalize submitted fields
  const name =
    typeof input?.name === "string"
      ? input.name.trim()
      : "";

  const email =
    typeof input?.email === "string"
      ? input.email.trim().toLowerCase()
      : "";

  const password =
    typeof input?.password === "string"
      ? input.password
      : "";

  const confirmPassword =
    typeof input?.confirmPassword === "string"
      ? input.confirmPassword
      : "";

  // 2. Validate name
  if (!name) {
    errors.name = "Name is required.";
  }

  // 3. Validate email
  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Please enter a valid email.";
  }

  // 4. Validate password
  if (!password) {
    errors.password = "Password is required.";

  } else if (password.length < 8) {
    errors.password =
      "Password must contain at least 8 characters.";

  } else if (
    !/[a-zA-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    errors.password =
      "Password must contain at least one letter and one number.";

  } else if (
    Buffer.byteLength(password, "utf8") >
    MAX_PASSWORD_BYTES
  ) {
    errors.password = "Password exceeds 72 bytes.";
  }

  // 5. Validate password confirmation
  if (!confirmPassword) {
    errors.confirmPassword =
      "Please confirm your password.";

  } else if (confirmPassword !== password) {
    errors.confirmPassword =
      "Passwords do not match.";
  }

  // 6. Return validation errors
  if (Object.keys(errors).length > 0) {
    return {
      data: null,
      errors,
    };
  }

  // 7. Return only validated registration fields
  return {
    data: {
      name,
      email,
      password,
    },
    errors: {},
  };
}
