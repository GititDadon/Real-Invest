import * as analysisService from "../services/analysis.service.js";

// POST /api/analyses
export async function createAnalysis(req, res) {
  const analysis = await analysisService.createAnalysis(req.user._id, req.validated.body);

  res.status(201).json({ success: true, data: analysis });
}

// GET /api/analyses
export async function listAnalyses(req, res) {
  const { items, meta } = await analysisService.listAnalyses(req.user._id, req.validated.query);

  res.status(200).json({ success: true, data: items, meta });
}

// GET /api/analyses/:id
export async function getAnalysis(req, res) {
  const analysis = await analysisService.getAnalysis(req.user._id, req.validated.params.id);

  res.status(200).json({ success: true, data: analysis });
}

// PATCH /api/analyses/:id
export async function updateAnalysis(req, res) {
  const analysis = await analysisService.updateAnalysisInputs(
    req.user._id,
    req.validated.params.id,
    req.validated.body
  );

  res.status(200).json({ success: true, data: analysis });
}

// POST /api/analyses/:id/open
export async function openAnalysis(req, res) {
  const analysis = await analysisService.markAnalysisOpened(
    req.user._id,
    req.validated.params.id
  );

  res.status(200).json({ success: true, data: analysis });
}

// DELETE /api/analyses/:id
export async function deleteAnalysis(req, res) {
  await analysisService.deleteAnalysis(req.user._id, req.validated.params.id);

  res.status(200).json({ success: true });
}
