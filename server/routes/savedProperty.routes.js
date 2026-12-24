import express from "express";
import {
  deleteSavedProperty,
  getSavedProperty,
  listSavedProperties,
  saveProperty,
  updateSavedProperty,
} from "../controllers/savedProperty.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireDb } from "../middleware/db.middleware.js";
import { savePropertyLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { paginationQuerySchema } from "../validators/common.validator.js";
import {
  savedPropertyParamsSchema,
  savePropertySchema,
  updateSavedPropertySchema,
} from "../validators/savedProperty.validator.js";

const router = express.Router();

// Saved properties belong to the signed-in user
router.use(requireDb, authenticate);

// GET /api/saved-properties?page=&limit=
router.get("/", validate({ query: paginationQuerySchema }), listSavedProperties);

// POST /api/saved-properties  { url, note? }
router.post("/", savePropertyLimiter, validate({ body: savePropertySchema }), saveProperty);

// GET /api/saved-properties/:id
router.get("/:id", validate({ params: savedPropertyParamsSchema }), getSavedProperty);

// PATCH /api/saved-properties/:id  { note }
router.patch(
  "/:id",
  validate({ params: savedPropertyParamsSchema, body: updateSavedPropertySchema }),
  updateSavedProperty
);

// DELETE /api/saved-properties/:id
router.delete("/:id", validate({ params: savedPropertyParamsSchema }), deleteSavedProperty);

export default router;
