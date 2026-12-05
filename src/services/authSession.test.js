
import {
  beforeEach,
  afterEach,
  test,
} from "node:test";

import assert from "node:assert/strict";

import {
  getCurrentUser,
  getCurrentUserId,
  refreshCurrentUser,
  subscribeAuth,
  registerUser,
  loginUser,
  logoutUser,
  requestPasswordReset,
  resetPassword,
} from "./authSession.js";

// ==============================
// Test data
// ==============================

const owner = {
  id: "owner-test-id",
  name: "Test Owner",
  email: "owner@example.com",
  role: "owner",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const admin = {
  ...owner,
  id: "admin-test-id",
  name: "Test Admin",
  email: "admin@example.com",
  role: "admin",
};

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;

let capturedRequest;

// ==============================
// Mock helpers
// ==============================

function createResponse(status, payload) {
  return new Response(
    JSON.stringify(payload),
    {
      status,
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
}

function mockResponse(status, payload) {
  globalThis.fetch = async (url, options) => {
    capturedRequest = { url, options };

    return createResponse(status, payload);
  };
}

function mockUser(user, status = 200) {
  mockResponse(status, {
    success: true,
    data: { user },
    message: "Success",
  });
}

function mockSuccess() {
  mockResponse(200, {
    success: true,
    data: null,
    message: "Success",
  });
}

function mockError(status, message) {
  mockResponse(status, {
    success: false,
    data: null,
    message,
  });
}

// ==============================
// Test setup and cleanup
// ==============================

beforeEach(async () => {
  globalThis.window = new EventTarget();

  // Begin every test without an authenticated session
  mockError(401, "Login required");

  await refreshCurrentUser();

  capturedRequest = null;
});

afterEach(() => {
  globalThis.fetch = originalFetch;

  if (originalWindow === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
});

// ==============================
// Authentication session tests
// ==============================

// Test 1
test("Initial authentication state is empty", () => {
  assert.equal(getCurrentUser(), null);
  assert.equal(getCurrentUserId(), null);
});

// Test 2
test("Registration automatically authenticates the owner", async () => {
  mockUser(owner, 201);

  const user = await registerUser({
    name: owner.name,
    email: owner.email,
    password: "Password123",
    confirmPassword: "Password123",
  });

  assert.deepEqual(user, owner);
  assert.equal(getCurrentUserId(), owner.id);

  assert.ok(
    capturedRequest.url.endsWith("/auth/register")
  );
});

// Test 3
test("Owner login updates authentication state", async () => {
  mockUser(owner);

  const user = await loginUser(
    owner.email,
    "Password123"
  );

  assert.equal(user.role, "owner");
  assert.deepEqual(getCurrentUser(), owner);

  assert.equal(
    capturedRequest.options.credentials,
    "include"
  );

  assert.equal(
    new Headers(capturedRequest.options.headers)
      .get("X-Omnia-CSRF"),
    "1"
  );
});

// Test 4
test("Administrator login updates authentication state", async () => {
  mockUser(admin);

  const user = await loginUser(
    admin.email,
    "Password123"
  );

  assert.equal(user.role, "admin");
  assert.equal(getCurrentUserId(), admin.id);
});

// Test 5
test("Failed login preserves the existing session", async () => {
  mockUser(owner);

  await loginUser(owner.email, "Password123");

  mockError(
    401,
    "Email or password is incorrect."
  );

  await assert.rejects(
    () => loginUser(
      admin.email,
      "WrongPassword"
    ),
    { status: 401 }
  );

  assert.equal(getCurrentUserId(), owner.id);
});

// Test 6
test("Restores a valid authentication session", async () => {
  mockUser(owner);

  const user = await refreshCurrentUser();

  assert.deepEqual(user, owner);

  assert.ok(
    capturedRequest.url.endsWith("/auth/me")
  );

  assert.equal(
    capturedRequest.options.method,
    "GET"
  );
});

// Test 7
test("Clears expired and suspended authentication sessions", async () => {
  for (const status of [401, 403]) {
    mockUser(owner);

    await refreshCurrentUser();

    mockError(status, "Session unavailable");

    const user = await refreshCurrentUser();

    assert.equal(user, null);
    assert.equal(getCurrentUserId(), null);
  }
});

// Test 8
test("Network failure preserves existing authentication state", async () => {
  mockUser(owner);

  await refreshCurrentUser();

  globalThis.fetch = async () => {
    throw new Error("Simulated network failure");
  };

  await assert.rejects(
    () => refreshCurrentUser(),
    { status: 0 }
  );

  assert.equal(getCurrentUserId(), owner.id);
});

// Test 9
test("Successful logout clears authentication state", async () => {
  mockUser(owner);

  await refreshCurrentUser();

  mockSuccess();

  await logoutUser();

  assert.equal(getCurrentUser(), null);
  assert.equal(getCurrentUserId(), null);

  assert.ok(
    capturedRequest.url.endsWith("/auth/logout")
  );
});

// Test 10
test("Failed logout preserves authentication state", async () => {
  mockUser(owner);

  await refreshCurrentUser();

  mockError(500, "Server error");

  await assert.rejects(
    () => logoutUser(),
    { status: 500 }
  );

  assert.equal(getCurrentUserId(), owner.id);
});

// Test 11
test("Password recovery preserves authentication state", async () => {
  mockUser(owner);

  await refreshCurrentUser();

  mockSuccess();

  const response = await requestPasswordReset(
    owner.email
  );

  assert.equal(response.success, true);

  assert.deepEqual(
    JSON.parse(capturedRequest.options.body),
    { email: owner.email }
  );

  assert.ok(
    capturedRequest.url.endsWith(
      "/auth/forgot-password"
    )
  );

  assert.equal(getCurrentUserId(), owner.id);
});

// Test 12
test("Successful password reset clears authentication state", async () => {
  mockUser(owner);

  await refreshCurrentUser();

  mockSuccess();

  const token = "a".repeat(64);

  await resetPassword(
    token,
    "NewPassword123",
    "NewPassword123"
  );

  assert.deepEqual(
    JSON.parse(capturedRequest.options.body),
    {
      token,
      password: "NewPassword123",
      confirmPassword: "NewPassword123",
    }
  );

  assert.ok(
    capturedRequest.url.endsWith(
      "/auth/reset-password"
    )
  );

  assert.equal(getCurrentUser(), null);
  assert.equal(getCurrentUserId(), null);
});

// Test 13
test("Excludes sensitive fields and prevents user state mutation", async () => {
  mockUser({
    ...owner,
    passwordHash: "sensitive-hash",
    token: "sensitive-token",
    tokenVersion: 1,
  });

  await refreshCurrentUser();

  const user = getCurrentUser();

  assert.deepEqual(user, owner);

  assert.equal(
    "passwordHash" in user,
    false
  );

  assert.equal("token" in user, false);
  assert.equal("tokenVersion" in user, false);

  assert.equal(
    Object.isFrozen(user),
    true
  );
});

// Test 14
test("Authentication subscriptions notify and unsubscribe correctly", async () => {
  let authEvents = 0;
  let dataEvents = 0;

  const unsubscribe = subscribeAuth(() => {
    authEvents++;
  });

  window.addEventListener(
    "omnia:data-changed",
    () => {
      dataEvents++;
    }
  );

  mockUser(owner);

  await refreshCurrentUser();

  assert.equal(authEvents, 1);
  assert.equal(dataEvents, 1);

  unsubscribe();

  mockSuccess();

  await logoutUser();

  assert.equal(authEvents, 1);
  assert.equal(dataEvents, 2);
});

// Test 15
test("Outdated session responses cannot overwrite newer login", async () => {
  let resolveOldRequest;

  globalThis.fetch = () =>
    new Promise(resolve => {
      resolveOldRequest = resolve;
    });

  const pendingRefresh = refreshCurrentUser();

  mockUser(admin);

  await loginUser(
    admin.email,
    "Password123"
  );

  resolveOldRequest(
    createResponse(200, {
      success: true,
      data: { user: owner },
      message: "Success",
    })
  );

  await pendingRefresh;

  assert.equal(
    getCurrentUserId(),
    admin.id
  );
});

// Test 16
test("Prevents overlapping authentication operations", async () => {
  let resolvePendingLogin;

  globalThis.fetch = () =>
    new Promise(resolve => {
      resolvePendingLogin = resolve;
    });

  const pendingLogin = loginUser(
    owner.email,
    "Password123"
  );

  await assert.rejects(
    () => logoutUser(),
    /Another authentication operation is in progress/
  );

  resolvePendingLogin(
    createResponse(200, {
      success: true,
      data: { user: owner },
      message: "Success",
    })
  );

  await pendingLogin;

  assert.equal(getCurrentUserId(), owner.id);
});
