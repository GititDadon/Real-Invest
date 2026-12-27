import express from "express";
import {
  createAnalysis,
  deleteAnalysis,
  getAnalysis,
  listAnalyses,
  openAnalysis,
  updateAnalysis,
} from "../controllers/analysis.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireDb } from "../middleware/db.middleware.js";
import { analysisLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  analysisParamsSchema,
  createAnalysisSchema,
  listAnalysesQuerySchema,
  updateAnalysisSchema,
} from "../validators/analysis.validator.js";

const router = express.Router();

// Analyses belong to the signed-in user
router.use(requireDb, authenticate);

// POST /api/analyses  { source: "saved", propertyId, inputs } | { source: "link", url, inputs }
router.post("/", analysisLimiter, validate({ body: createAnalysisSchema }), createAnalysis);

// GET /api/analyses?page=&limit=&propertyId=
router.get("/", validate({ query: listAnalysesQuerySchema }), listAnalyses);

// GET /api/analyses/:id
router.get("/:id", validate({ params: analysisParamsSchema }), getAnalysis);

// PATCH /api/analyses/:id  { inputs: {...} } - results are recalculated
router.patch(
  "/:id",
  validate({ params: analysisParamsSchema, body: updateAnalysisSchema }),
  updateAnalysis
);

// POST /api/analyses/:id/open - opened by the user: first in the history
router.post("/:id/open", validate({ params: analysisParamsSchema }), openAnalysis);

// DELETE /api/analyses/:id
router.delete("/:id", validate({ params: analysisParamsSchema }), deleteAnalysis);

export default router;
