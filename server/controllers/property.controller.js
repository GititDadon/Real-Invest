import * as propertyService from "../services/property.service.js";

// GET /api/properties
export async function getProperties(req, res) {
  const { page, ...filters } = req.validated.query;
  const result = await propertyService.searchProperties(filters, page);

  res.status(200).json({
    success: true,
    ...result,
  });
}

// GET /api/properties/yad2/:adId
export async function getYad2Listing(req, res) {
  const listing = await propertyService.getYad2Listing(req.validated.params.adId);

  res.status(200).json({
    success: true,
    listing,
  });
}
