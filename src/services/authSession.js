
import * as authApi from "./authApi.js";

// Store public user information in memory only
let currentUser = null;

// Protect against outdated session restoration responses
let sessionRevision = 0;
let mutationInProgress = false;

const AUTH_CHANGE_EVENT = "omnia:auth-changed";

// Update the current authenticated user
function setCurrentUser(user) {
  if (user !== null) {
    if (
      typeof user?.id !== "string" ||
      !["owner", "admin"].includes(user.role) ||
      user.status !== "active"
    ) {
      throw new Error(
        "Invalid authenticated user response."
      );
    }
  }

  currentUser = user
    ? Object.freeze({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
      })
    : null;

  // Notify frontend components of authentication changes
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new Event(AUTH_CHANGE_EVENT)
    );

    // Preserve the existing shared data-change event
    window.dispatchEvent(
      new Event("omnia:data-changed")
    );
  }

  return currentUser;
}

// Subscribe to authentication state changes
export function subscribeAuth(listener) {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(
    AUTH_CHANGE_EVENT,
    listener
  );

  return () => {
    window.removeEventListener(
      AUTH_CHANGE_EVENT,
      listener
    );
  };
}

// Extract the authenticated user from an API response
function extractUser(response) {
  const user = response?.data?.user;

  if (!user) {
    throw new Error(
      "The server returned an invalid user response."
    );
  }

  return user;
}

// Prevent overlapping authentication mutations
async function runSessionMutation(operation) {
  if (mutationInProgress) {
    throw new Error(
      "Another authentication operation is in progress."
    );
  }

  mutationInProgress = true;
  sessionRevision++;

  try {
    return await operation();

  } finally {
    mutationInProgress = false;
    sessionRevision++;
  }
}

// ==============================
// Current user functions
// ==============================

// Preserve the synchronous current-user interface
export function getCurrentUser() {
  return currentUser;
}

// Preserve the synchronous current-user ID interface
export function getCurrentUserId() {
  return currentUser?.id ?? null;
}

// Restore the session using the backend authentication cookie
export async function refreshCurrentUser() {
  if (mutationInProgress) {
    return currentUser;
  }

  const revision = ++sessionRevision;

  try {
    const response =
      await authApi.getCurrentUser();

    // Ignore an outdated request
    if (revision !== sessionRevision) {
      return currentUser;
    }

    return setCurrentUser(
      extractUser(response)
    );

  } catch (error) {
    if (revision !== sessionRevision) {
      return currentUser;
    }

    // Expired, missing, or suspended session
    if (
      error.status === 401 ||
      error.status === 403
    ) {
      return setCurrentUser(null);
    }

    // Do not treat connection failures as invalid sessions
    throw error;
  }
}

// ==============================
// A1: Registration
// ==============================

export async function registerUser(userData) {
  return runSessionMutation(async () => {
    const response =
      await authApi.register(userData);

    return setCurrentUser(
      extractUser(response)
    );
  });
}

// ==============================
// A2: Login and logout
// ==============================

export async function loginUser(email, password) {
  return runSessionMutation(async () => {
    const response = await authApi.login(
      email,
      password
    );

    return setCurrentUser(
      extractUser(response)
    );
  });
}

export async function logoutUser() {
  return runSessionMutation(async () => {
    const response =
      await authApi.logout();

    // Clear frontend authentication state
    // only after successful backend logout
    setCurrentUser(null);

    return response;
  });
}

// ==============================
// A3: Password recovery
// ==============================

export async function requestPasswordReset(email) {
  return authApi.requestPasswordReset(email);
}

export async function resetPassword(
  token,
  password,
  confirmPassword
) {
  return runSessionMutation(async () => {
    const response =
      await authApi.resetPassword(
        token,
        password,
        confirmPassword
      );

    // A successful password reset requires a new login
    setCurrentUser(null);

    return response;
  });
}
