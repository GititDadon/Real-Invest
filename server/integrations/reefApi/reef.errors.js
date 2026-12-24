import { AppError } from "../../utils/AppError.js";

/** ReefAPI failed, timed out or is not configured (502: the fault is upstream). */
export class ReefApiError extends AppError {
  constructor(message = "ReefAPI request failed", { cause } = {}) {
    super(message, { statusCode: 502, code: "REEF_API_ERROR", cause });
  }
}

/** Yad2's address search knows no place by the searched name. */
export class LocationNotFoundError extends AppError {
  constructor(message = "Unknown location", { cause } = {}) {
    super(message, { statusCode: 404, code: "LOCATION_NOT_FOUND", cause });
  }
}

/** The Yad2 listing does not exist (any more). */
export class ListingNotFoundError extends AppError {
  constructor(message = "Listing not found") {
    super(message, { statusCode: 404, code: "LISTING_NOT_FOUND" });
  }
}
