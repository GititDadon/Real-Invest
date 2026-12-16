import {
  fetchListing,
  fetchProperties,
  ListingNotFoundError,
} from "../services/property.service.js";

async function getProperties(req, res) {
  try {
    const page = Number(req.query.page) || 1;

    const filters = {
      region: req.query.region,
      location: req.query.location,
      city_id: req.query.city_id,
      deal_type: req.query.deal_type,
    };

    Object.keys(filters).forEach((key) => {
      if (!filters[key]) {
        delete filters[key];
      }
    });

    // אם לא נשלח region או location, מגדירים ברירת מחדל כדי שיד2 תחזיר תוצאות
    if (!filters.region && !filters.location) {
      filters.region = 1;
    }

    const result = await fetchProperties(filters, page);

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get properties error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch properties",
    });
  }
}

export { getProperties };

async function getYad2Listing(req, res) {
  try {
    const listing = await fetchListing(req.params.adId);

    res.status(200).json({
      success: true,
      listing,
    });
  } catch (error) {
    if (error instanceof ListingNotFoundError) {
      return res.status(404).json({
        success: false,
        message: "Listing not found",
      });
    }

    console.error("Get Yad2 listing error:", error);
    res.status(502).json({
      success: false,
      message: "Failed to fetch listing",
    });
  }
}

export { getYad2Listing };
