import express from "express";
import { calculate } from "../controllers/finance.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { previewInputsSchema } from "../validators/analysis.validator.js";

const router = express.Router();

// POST /api/finance/calculate - preview of the results, nothing is saved
router.post("/calculate", validate({ body: previewInputsSchema }), calculate);

export default router;
