const API_BASE_URL = (import.meta.env?.VITE_API_URL || "").replace(/\/$/, "");
const ANALYSES_ENDPOINT = `${API_BASE_URL}/api/analyses`;

function normalizeAnalysis(item) {
  if (!item || typeof item !== "object") return item;

  const id = item.id ?? item._id ?? "";
  const propertyTitle =
    item.propertyName ||
    item.propertyTitle ||
    item.property?.title ||
    item.title ||
    "ניתוח השקעה";
  const grossYield = item.grossYield ?? item.capRate ?? item.yield ?? null;
  const monthlyCashFlow =
    item.monthlyCashFlow ?? item.cashFlow ?? item.metrics?.monthlyCashFlow ?? null;
  const purchasePrice =
    item.purchasePrice ?? item.inputs?.purchasePrice ?? null;

  return {
    ...item,
    id,
    propertyName: propertyTitle,
    propertyTitle,
    purchasePrice,
    grossYield,
    monthlyCashFlow,
  };
}

export async function getSavedAnalyses() {
  const response = await fetch(ANALYSES_ENDPOINT);

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "טעינת היסטוריית הניתוחים נכשלה");
  }

  const data = await response.json();
  const list = Array.isArray(data)
    ? data
    : data?.analyses || data?.data || [];

  return list.map(normalizeAnalysis);
}

export async function saveAnalysis(analysis) {
  const response = await fetch(ANALYSES_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(analysis),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "שמירת הניתוח נכשלה");
  }

  const data = await response.json();
  const created = data?.analysis || data?.data || data;
  return normalizeAnalysis(created);
}

export async function deleteAnalysis(analysisId) {
  const response = await fetch(
    `${ANALYSES_ENDPOINT}/${encodeURIComponent(analysisId)}`,
    { method: "DELETE" }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "מחיקת הניתוח נכשלה");
  }

  return response.json().catch(() => ({ ok: true }));
}