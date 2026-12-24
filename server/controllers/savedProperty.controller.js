import * as savedPropertyService from "../services/savedProperty.service.js";

// GET /api/saved-properties
export async function listSavedProperties(req, res) {
  const { items, meta } = await savedPropertyService.listSavedProperties(
    req.user._id,
    req.validated.query
  );

  res.status(200).json({ success: true, data: items, meta });
}

// POST /api/saved-properties
export async function saveProperty(req, res) {
  const savedProperty = await savedPropertyService.saveProperty(
    req.user._id,
    req.validated.body
  );

  res.status(201).json({ success: true, data: savedProperty });
}

// GET /api/saved-properties/:id
export async function getSavedProperty(req, res) {
  const savedProperty = await savedPropertyService.getSavedProperty(
    req.user._id,
    req.validated.params.id
  );

  res.status(200).json({ success: true, data: savedProperty });
}

// PATCH /api/saved-properties/:id
export async function updateSavedProperty(req, res) {
  const savedProperty = await savedPropertyService.updateNote(
    req.user._id,
    req.validated.params.id,
    req.validated.body
  );

  res.status(200).json({ success: true, data: savedProperty });
}

// DELETE /api/saved-properties/:id
export async function deleteSavedProperty(req, res) {
  await savedPropertyService.deleteSavedProperty(
    req.user._id,
    req.validated.params.id
  );

  res.status(200).json({ success: true });
}
