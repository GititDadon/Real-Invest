const REEF_API_URL = "https://api.reefapi.com/yad2/v1/real_estate/search";

const apiKey = process.env.REEF_API_KEY;

async function fetchProperties(filters = {}, page = 1) {
  // בדיקה שמפתח ה-API קיים
  if (!apiKey) {
    throw new Error("REEF_API_KEY is missing");
  }

  // שליחת בקשה ל-ReefAPI
  const response = await fetch(REEF_API_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...filters,
      deal_type: "sale",
      page,
    }),
  });

  // בדיקת תקינות התגובה
  if (!response.ok) {
    throw new Error(`ReefAPI error: ${response.status}`);
  }

  const result = await response.json();

  if (!result.ok) {
    throw new Error(result.error || "ReefAPI request failed");
  }

  // חילוץ רשימת הנכסים
  const properties = result.data?.listings || [];

  return {
    properties,
    page,
    hasProperties: properties.length > 0,
  };
}

export { fetchProperties };