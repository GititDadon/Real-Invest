import { fetchProperties } from "../services/property.service.js";
async function getProperties(req, res) {
  try {
    // קבלת מספר העמוד מתנאי הבקשה
    const page = Number(req.query.page) || 1;

    // קבלת פילטרים מהבקשה
    const filters = {
      region: req.query.region,
      city_id: req.query.city_id,
    };

    // הסרת פילטרים שלא נשלחו
    Object.keys(filters).forEach((key) => {
      if (!filters[key]) {
        delete filters[key];
      }
    });

    // שליפת הנכסים מה-API
    const result = await fetchProperties(filters, page);

    // החזרת הנתונים ללקוח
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