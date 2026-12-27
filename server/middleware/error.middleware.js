import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

function formatZodIssues(error) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

/** Maps any thrown error to an AppError with the right HTTP status. */
function toAppError(err) {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return new AppError("Validation failed", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      details: formatZodIssues(err),
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return new AppError(`Invalid value for ${err.path}`, {
      statusCode: 400,
      code: "INVALID_ID",
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return new AppError("Validation failed", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      details: Object.values(err.errors).map((error) => ({
        path: error.path,
        message: error.message,
      })),
    });
  }

  if (
    err?.name === "VersionError" ||
    err?.name === "ParallelSaveError"
  ) {
    return AppError.conflict(
      "Analysis changed in another request",
      { reason: "STALE_ANALYSIS" }
    );
  }

  // Unique index violation (e.g. the same property saved twice)
  if (err?.code === 11000) {
    return new AppError("Resource already exists", {
      statusCode: 409,
      code: "DUPLICATE",
      details: { fields: Object.keys(err.keyValue || {}) },
    });
  }

  if (err?.name === "TokenExpiredError") {
    return new AppError("Session expired", {
      statusCode: 401,
      code: "TOKEN_EXPIRED",
    });
  }

  if (err?.name === "JsonWebTokenError" || err?.name === "NotBeforeError") {
    return new AppError("Invalid token", {
      statusCode: 401,
      code: "INVALID_TOKEN",
    });
  }

  // Thrown by express.json()
  if (err?.type === "entity.parse.failed") {
    return new AppError("Malformed JSON body", {
      statusCode: 400,
      code: "INVALID_JSON",
    });
  }

  if (err?.type === "entity.too.large") {
    return new AppError("Request body too large", {
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
    });
  }

  return new AppError("Internal server error");
}

export function notFound(req, res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// Express recognizes an error handler by its four parameters
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const error = toAppError(err);

  if (error.statusCode >= 500) {
    console.error(err);
  }

  const body = {
    success: false,
    code: error.code,
    message: error.message,
  };

  if (error.details) {
    body.details = error.details;
  }

  // Stack traces only for unexpected bugs, and never in production
  const isUnexpected = !(err instanceof AppError);
  if (!env.isProduction && isUnexpected && err?.stack) {
    body.stack = err.stack;
  }

  res.status(error.statusCode).json(body);
}
