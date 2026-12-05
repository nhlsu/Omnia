
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  apiRequest,
  ApiError,
} from "./apiClient.js";

import {
  login,
  logout,
  getCurrentUser,
  register,
  requestPasswordReset,
  resetPassword,
} from "./authApi.js";

const BASE_URL = "http://localhost:5000/api";

const SUCCESS_RESPONSE = {
  success: true,
  data: {
    user: {
      id: "test-user",
      role: "owner",
    },
  },
  message: "Success",
};

// Helper for mocking HTTP requests
function mockFetch(
  t,
  payload = SUCCESS_RESPONSE,
  status = 200
) {
  return t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(JSON.stringify(payload), {
        status,
        headers: {
          "Content-Type": "application/json",
        },
      })
  );
}

// ==============================
// Shared API client tests
// ==============================

test("Uses the correct backend API URL", async (t) => {
  const fetchMock = mockFetch(t);

  await apiRequest("/auth/me");

  const [url] = fetchMock.mock.calls[0].arguments;

  assert.equal(url, `${BASE_URL}/auth/me`);
});

test("Includes authentication cookies", async (t) => {
  const fetchMock = mockFetch(t);

  await apiRequest("/auth/me");

  const [, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(options.credentials, "include");
});

test("Adds CSRF headers to unsafe requests", async (t) => {
  const fetchMock = mockFetch(t);

  for (const method of [
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
  ]) {
    await apiRequest("/test", { method });
  }

  for (const call of fetchMock.mock.calls) {
    const [, options] = call.arguments;

    assert.equal(
      options.headers["X-Omnia-CSRF"],
      "1"
    );
  }
});

test("Does not add CSRF headers to safe requests", async (t) => {
  const fetchMock = mockFetch(t);

  for (const method of ["GET", "HEAD", "OPTIONS"]) {
    await apiRequest("/test", { method });
  }

  for (const call of fetchMock.mock.calls) {
    const [, options] = call.arguments;

    assert.equal(
      options.headers["X-Omnia-CSRF"],
      undefined
    );
  }
});

test("Serializes JSON request bodies", async (t) => {
  const fetchMock = mockFetch(t);

  const body = {
    email: "test@example.com",
    password: "TestPassword123",
  };

  await apiRequest("/auth/login", {
    method: "POST",
    body,
  });

  const [, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(
    options.headers["Content-Type"],
    "application/json"
  );

  assert.deepEqual(
    JSON.parse(options.body),
    body
  );
});

test("Returns the complete successful API response", async (t) => {
  mockFetch(t);

  const result = await apiRequest("/auth/me");

  assert.deepEqual(result, SUCCESS_RESPONSE);
});

test("Rejects redirects", async (t) => {
  const fetchMock = mockFetch(t);

  await apiRequest("/auth/me");

  const [, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(options.redirect, "error");
});

test("Preserves unsuccessful HTTP status codes", async (t) => {
  const fetchMock = mockFetch(t);

  for (const status of [400, 401, 403, 423, 429, 500]) {
    fetchMock.mock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            success: false,
            message: "Request failed",
          }),
          { status }
        )
    );

    await assert.rejects(
      () => apiRequest("/test"),
      (error) =>
        error instanceof ApiError &&
        error.status === status
    );
  }
});

test("Preserves field-level validation errors", async (t) => {
  mockFetch(
    t,
    {
      success: false,
      message: "Validation failed",
      errors: {
        email: "Invalid email",
      },
    },
    400
  );

  await assert.rejects(
    () => apiRequest("/auth/login", {
      method: "POST",
    }),
    (error) =>
      error instanceof ApiError &&
      error.status === 400 &&
      error.errors.email === "Invalid email"
  );
});

test("Rejects unsuccessful API payloads with HTTP 200", async (t) => {
  mockFetch(t, {
    success: false,
    message: "Request unsuccessful",
  });

  await assert.rejects(
    () => apiRequest("/test"),
    ApiError
  );
});

test("Handles network failures", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Simulated network failure");
  });

  await assert.rejects(
    () => apiRequest("/test"),
    (error) =>
      error instanceof ApiError &&
      error.status === 0
  );
});

test("Handles invalid JSON responses", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response("<html>Unexpected response</html>", {
      status: 502,
    })
  );

  await assert.rejects(
    () => apiRequest("/test"),
    (error) =>
      error instanceof ApiError &&
      error.status === 502 &&
      error.message ===
        "The server returned an unexpected response."
  );
});

test("Handles empty successful responses", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response(null, {
      status: 204,
    })
  );

  assert.equal(
    await apiRequest("/test", {
      method: "DELETE",
    }),
    null
  );
});

test("Rejects invalid API endpoints before fetching", async (t) => {
  const fetchMock = mockFetch(t);

  for (const endpoint of [
    "",
    undefined,
    "auth/login",
    "https://example.com",
    "//example.com",
    "/test#fragment",
    "/test\ninvalid",
    "/test\\invalid",
  ]) {
    await assert.rejects(
      () => apiRequest(endpoint),
      /A valid API endpoint is required/
    );
  }

  assert.equal(fetchMock.mock.callCount(), 0);
});

test("Rejects request bodies for GET and HEAD", async (t) => {
  const fetchMock = mockFetch(t);

  for (const method of ["GET", "HEAD"]) {
    await assert.rejects(
      () => apiRequest("/test", {
        method,
        body: {},
      }),
      /GET and HEAD requests cannot include a body/
    );
  }

  assert.equal(fetchMock.mock.callCount(), 0);
});

test("Preserves request cancellation", async (t) => {
  const controller = new AbortController();

  controller.abort();

  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async () => {
      throw new DOMException(
        "Request aborted",
        "AbortError"
      );
    }
  );

  await assert.rejects(
    () => apiRequest("/test", {
      signal: controller.signal,
    }),
    (error) =>
      error.name === "AbortError" &&
      !(error instanceof ApiError)
  );

  const [, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(options.signal, controller.signal);
});

// ==============================
// Account API function tests
// ==============================

test("Login sends the correct endpoint and credentials", async (t) => {
  const fetchMock = mockFetch(t);

  await login(
    "test@example.com",
    "TestPassword123"
  );

  const [url, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(url, `${BASE_URL}/auth/login`);
  assert.equal(options.method, "POST");

  assert.deepEqual(JSON.parse(options.body), {
    email: "test@example.com",
    password: "TestPassword123",
  });
});

test("Logout sends the correct endpoint without a body", async (t) => {
  const fetchMock = mockFetch(t);

  await logout();

  const [url, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(url, `${BASE_URL}/auth/logout`);
  assert.equal(options.method, "POST");
  assert.equal(options.body, undefined);
});

test("Current user uses the authenticated GET endpoint", async (t) => {
  const fetchMock = mockFetch(t);

  await getCurrentUser();

  const [url, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(url, `${BASE_URL}/auth/me`);
  assert.equal(options.method, "GET");
});

test("Registration excludes unauthorized account fields", async (t) => {
  const fetchMock = mockFetch(t);

  await register({
    name: "Test User",
    email: "test@example.com",
    password: "TestPassword123",
    confirmPassword: "TestPassword123",
    role: "admin",
    status: "active",
  });

  const [url, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(url, `${BASE_URL}/auth/register`);
  assert.equal(options.method, "POST");

  const body = JSON.parse(options.body);

  assert.deepEqual(body, {
    name: "Test User",
    email: "test@example.com",
    password: "TestPassword123",
    confirmPassword: "TestPassword123",
  });

  assert.equal("role" in body, false);
  assert.equal("status" in body, false);
});

test("Forgot-password sends the correct email", async (t) => {
  const fetchMock = mockFetch(t);

  await requestPasswordReset("test@example.com");

  const [url, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(
    url,
    `${BASE_URL}/auth/forgot-password`
  );

  assert.equal(options.method, "POST");

  assert.deepEqual(JSON.parse(options.body), {
    email: "test@example.com",
  });
});

test("Reset-password sends the token and new password", async (t) => {
  const fetchMock = mockFetch(t);

  await resetPassword(
    "synthetic-reset-token",
    "NewPassword123",
    "NewPassword123"
  );

  const [url, options] =
    fetchMock.mock.calls[0].arguments;

  assert.equal(
    url,
    `${BASE_URL}/auth/reset-password`
  );

  assert.equal(options.method, "POST");

  assert.deepEqual(JSON.parse(options.body), {
    token: "synthetic-reset-token",
    password: "NewPassword123",
    confirmPassword: "NewPassword123",
  });
});

test("All account functions propagate backend errors", async (t) => {
  mockFetch(
    t,
    {
      success: false,
      message: "Validation failed",
      errors: {
        email: "Invalid email",
      },
    },
    400
  );

  const operations = [
    () => login("test@example.com", "TestPassword123"),
    () => logout(),
    () => getCurrentUser(),
    () => register({
      name: "Test User",
      email: "test@example.com",
      password: "TestPassword123",
      confirmPassword: "TestPassword123",
    }),
    () => requestPasswordReset("test@example.com"),
    () => resetPassword(
      "test-token",
      "NewPassword123",
      "NewPassword123"
    ),
  ];

  for (const operation of operations) {
    await assert.rejects(
      operation,
      (error) =>
        error instanceof ApiError &&
        error.status === 400 &&
        error.errors.email === "Invalid email"
    );
  }
});
