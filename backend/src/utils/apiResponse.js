// Send a successful API response
export function sendSuccess(
  res,
  data = null,
  message = "Success",
  statusCode = 200
) {
  return res.status(statusCode).json({
    success: true,
    data: data,
    message: message,
  });
}

// Send a failed API response
export function sendError(
  res,
  statusCode,
  message,
  errors = null
) {
  const response = {
    success: false,
    data: null,
    message: message,
  };

  // Include field-level errors when provided
  if (errors !== null) {
    response.errors = errors;
  }

  return res.status(statusCode).json(response);
}