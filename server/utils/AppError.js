/**
 * An expected error with an HTTP status.
 * Services throw it; error.middleware turns it into the response.
 */
export class AppError extends Error {
  constructor(
    message,
    { statusCode = 500, code = "INTERNAL_ERROR", details, cause } = {}
  ) {
    // cause keeps the technical reason for the logs; it is never sent to the client
    super(message, cause ? { cause } : undefined);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = "Bad request", details) {
    return new AppError(message, { statusCode: 400, code: "BAD_REQUEST", details });
  }

  static unauthorized(message = "Authentication required") {
    return new AppError(message, { statusCode: 401, code: "UNAUTHORIZED" });
  }

  static forbidden(message = "Access denied") {
    return new AppError(message, { statusCode: 403, code: "FORBIDDEN" });
  }

  static notFound(message = "Resource not found") {
    return new AppError(message, { statusCode: 404, code: "NOT_FOUND" });
  }

  static conflict(message = "Resource already exists", details) {
    return new AppError(message, { statusCode: 409, code: "CONFLICT", details });
  }

  static serviceUnavailable(message = "Service unavailable") {
    return new AppError(message, { statusCode: 503, code: "SERVICE_UNAVAILABLE" });
  }
}
