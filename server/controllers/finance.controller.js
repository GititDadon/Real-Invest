import { previewResults } from "../services/analysis.service.js";

// POST /api/finance/calculate - a quick calculation, nothing is saved
export function calculate(req, res) {
  res.status(200).json({
    success: true,
    data: previewResults(req.validated.body),
  });
}
