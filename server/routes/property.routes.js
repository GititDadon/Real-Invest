import express from "express";
import {
  getProperties,
  getYad2Listing,
} from "../controllers/property.controller.js";
import { listingLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  searchPropertiesQuerySchema,
  yad2ListingParamsSchema,
} from "../validators/property.validator.js";

const router = express.Router();

// Properties come from ReefAPI only: there is no create / update / delete.

// GET /api/properties
router.get(
  "/",
  validate({ query: searchPropertiesQuerySchema }),
  getProperties
);

// GET /api/properties/yad2/:adId  (single Yad2 listing by its token)
router.get(
  "/yad2/:adId",
  listingLimiter,
  validate({ params: yad2ListingParamsSchema }),
  getYad2Listing
);

export default router;
