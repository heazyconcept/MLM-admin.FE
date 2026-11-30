/**
 * Extracts a user-friendly error message from an API error response.
 * Handles NestJS validation arrays, custom error objects, HTTP status defaults,
 * and string fallback messages.
 */
export function extractApiErrorMessage(err: unknown, fallbackMessage = 'An unknown error occurred!'): string {
  if (!err) {
    return fallbackMessage;
  }

  if (typeof err === 'string' && err.trim().length > 0) {
    return err.trim();
  }

  const httpErr = err as {
    status?: number;
    error?: {
      message?: string | string[] | unknown;
      error?: string | unknown;
      detail?: string | unknown;
      code?: string;
    } | string;
    message?: string;
  };

  // If the error response body is a JSON string, attempt to parse it
  if (typeof httpErr.error === 'string' && httpErr.error.trim().length > 0) {
    try {
      const parsed = JSON.parse(httpErr.error) as unknown;
      return extractApiErrorMessage(parsed, fallbackMessage);
    } catch {
      return httpErr.error.trim();
    }
  }

  // If error response body is an object, or err itself is an error object
  const errorBody = (httpErr.error && typeof httpErr.error === 'object'
    ? httpErr.error
    : (err && typeof err === 'object' ? err : null)) as {
    message?: string | string[] | unknown;
    error?: string | unknown;
    detail?: string | unknown;
  } | null;

  if (errorBody) {
    // 1. Array of message strings (common in NestJS validation / business rules)
    if (Array.isArray(errorBody.message) && errorBody.message.length > 0) {
      const msgs = errorBody.message
        .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        .map(m => m.trim());
      if (msgs.length > 0) {
        return msgs.join(', ');
      }
    }

    // 2. String message
    if (typeof errorBody.message === 'string' && errorBody.message.trim().length > 0) {
      const msg = errorBody.message.trim();
      if (msg.toLowerCase() !== 'forbidden') {
        return msg;
      }
    }

    // 3. String error (ignore generic HTTP status names like "Forbidden", "Bad Request", etc.)
    const genericStatusWords = ['forbidden', 'unauthorized', 'bad request', 'internal server error', 'not found', 'error'];
    if (
      typeof errorBody.error === 'string' &&
      errorBody.error.trim().length > 0 &&
      !genericStatusWords.includes(errorBody.error.trim().toLowerCase())
    ) {
      return errorBody.error.trim();
    }

    // 4. String detail
    if (typeof errorBody.detail === 'string' && errorBody.detail.trim().length > 0) {
      return errorBody.detail.trim();
    }
  }

  // Fall back to HTTP status defaults if no specific message was found in the error body
  if (httpErr.status === 403) {
    return 'You do not have permission to perform this action.';
  }
  if (httpErr.status === 404) {
    return 'Resource not found.';
  }
  if (typeof httpErr.status === 'number' && httpErr.status >= 500) {
    return 'Server error. Please try again later.';
  }

  // Fall back to top-level message (ignoring Angular's internal Http failure string)
  if (typeof httpErr.message === 'string' && httpErr.message.trim().length > 0) {
    if (!httpErr.message.startsWith('Http failure response for')) {
      return httpErr.message.trim();
    }
  }

  return fallbackMessage;
}
