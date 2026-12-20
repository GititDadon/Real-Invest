import { isDbConnected } from "../config/db.js";
import { AppError } from "../utils/AppError.js";

/** 503 at once when MongoDB is not connected, instead of a hanging query. */
export function requireDb(req, res, next) {
  if (!isDbConnected()) {
    throw AppError.serviceUnavailable("Database is not available");
  }
  next();
}
