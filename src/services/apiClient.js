
// Determine the backend API base URL
const configuredBaseUrl =
  import.meta.env?.VITE_API_BASE_URL?.trim();

const API_BASE_URL = (
  configuredBaseUrl ||
  (
    import.meta.env?.PROD
      ? "/api"
      : "http://localhost:5000/api"
  )
).replace(/\/+$/, "");

const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

// Standardized API error
export class ApiError extends Error {
  constructor(message, status = 0, errors = null) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

// Shared function for communicating with the backend
export async function apiRequest(
  endpoint,
  {
    method = "GET",
    body,
    signal,
  } = {}
) {
  // 1. Validate the endpoint
  if (
    typeof endpoint !== "string" ||
    !endpoint.startsWith("/") ||
    endpoint.startsWith("//") ||
    endpoint.includes("\\") ||
    /[\r\n\t#]/.test(endpoint)
  ) {
    throw new Error("A valid API endpoint is required.");
  }

  const requestMethod = method.toUpperCase();

  // 2. Configure request headers
  const headers = {
    Accept: "application/json",
  };

  // Add CSRF protection to state-changing requests
  if (!SAFE_METHODS.has(requestMethod)) {
    headers["X-Omnia-CSRF"] = "1";
  }

  const options = {
    method: requestMethod,
    headers,

    // Include authentication cookies
    credentials: "include",

    redirect: "error",
    signal,
  };

  // 3. Configure JSON request body
  if (body !== undefined) {
    if (
      requestMethod === "GET" ||
      requestMethod === "HEAD"
    ) {
      throw new Error(
        "GET and HEAD requests cannot include a body."
      );
    }

    headers["Content-Type"] = "application/json";

    options.body = JSON.stringify(body);
  }

  // 4. Send the request
  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      options
    );

  } catch (error) {
    if (
      error.name === "AbortError" ||
      signal?.aborted
    ) {
      throw error;
    }

    throw new ApiError(
      "Unable to connect to the server. Please try again."
    );
  }

  // 5. Handle empty successful responses
  if (
    response.ok &&
    (
      response.status === 204 ||
      requestMethod === "HEAD"
    )
  ) {
    return null;
  }

  // 6. Parse the backend response
  let payload;

  try {
    payload = await response.json();

  } catch (error) {
    if (
      error.name === "AbortError" ||
      signal?.aborted
    ) {
      throw error;
    }

    throw new ApiError(
      "The server returned an unexpected response.",
      response.status
    );
  }

  // 7. Handle unsuccessful responses
  if (
    !response.ok ||
    payload?.success === false
  ) {
    throw new ApiError(
      payload?.message || "The request failed.",
      response.status,
      payload?.errors ?? null
    );
  }

  // 8. Return the backend response
  return payload;
}
