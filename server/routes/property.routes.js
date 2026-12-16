
import express from "express";
import { rateLimit } from "express-rate-limit";
import {
  getProperties,
  getYad2Listing,
} from "../controllers/property.controller.js";

const router = express.Router();

// Every lookup costs a ReefAPI credit, so cap how often one client can ask
const listingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many listing lookups" },
});

// GET /api/properties
router.get("/", getProperties);

// GET /api/properties/yad2/:adId  (single Yad2 listing by its token)
router.get("/yad2/:adId", listingLimiter, getYad2Listing);

export default router;
