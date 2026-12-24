import * as cityService from "../services/city.service.js";

// GET /api/cities
export async function getCities(req, res) {
  const regions = await cityService.getCities();

  // The list changes rarely: the browser may keep it for an hour
  res.set("Cache-Control", "public, max-age=3600");
  res.status(200).json({
    success: true,
    regions,
  });
}
