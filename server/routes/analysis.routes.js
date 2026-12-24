import { Router } from "express";
import {
  getAllAnalyses,
  createAnalysis,
  deleteAnalysisById,
} from "../controllers/analysis.controller.js";

const router = Router();

router.get("/", getAllAnalyses);
router.post("/", createAnalysis);
router.delete("/:id", deleteAnalysisById);

export default router;
