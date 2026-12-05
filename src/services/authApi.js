
import { apiRequest } from "./apiClient.js";

// Log in using email and password
export function login(email, password) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: {
      email,
      password,
    },
  });
}

// Log out of the current account
export function logout() {
  return apiRequest("/auth/logout", {
    method: "POST",
  });
}

// Retrieve the currently authenticated user
export function getCurrentUser() {
  return apiRequest("/auth/me", {
    method: "GET",
  });
}

// Register a new owner account
export function register({
  name,
  email,
  password,
  confirmPassword,
}) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: {
      name,
      email,
      password,
      confirmPassword,
    },
  });
}

// Request a password reset email
export function requestPasswordReset(email) {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    body: {
      email,
    },
  });
}

// Reset a password using a valid reset token
export function resetPassword(
  token,
  password,
  confirmPassword
) {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    body: {
      token,
      password,
      confirmPassword,
    },
  });
}
