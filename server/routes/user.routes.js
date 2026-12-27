import express from "express";
import {
  getMe,
  replaceInvestorProfile,
  updateMe,
} from "../controllers/user.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireDb } from "../middleware/db.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  investorProfileSchema,
  updateMeSchema,
} from "../validators/user.validator.js";

const router = express.Router();

// Every user route needs the database and a signed-in user
router.use(requireDb, authenticate);

// GET /api/users/me
router.get("/me", getMe);

// PATCH /api/users/me
router.patch("/me", validate({ body: updateMeSchema }), updateMe);

// PUT /api/users/me/investor-profile
router.put(
  "/me/investor-profile",
  validate({ body: investorProfileSchema }),
  replaceInvestorProfile
);

export default router;
