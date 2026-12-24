import { getPropertyDisplayName } from "../../utils/savedHelpers";

const RISK_LABELS = {
  low: "סיכון נמוך",
  medium: "סיכון בינוני",
  high: "סיכון גבוה",
};

function toFiniteNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const cleaned = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(cleaned) ? cleaned : null;
  }
  return null;
}

function pickFirstNumber(...values) {
  for (const value of values) {
    const parsed = toFiniteNumber(value);
    if (parsed !== null) return parsed;
  }
  return null;
}

function formatCurrency(amount) {
  const parsed = toFiniteNumber(amount);
  if (parsed === null) return "—";
  return `${Math.round(parsed).toLocaleString("he-IL")} ₪`;
}

function formatYield(grossYield) {
  const parsed = toFiniteNumber(grossYield);
  if (parsed === null) return "—";
  return `${parsed.toFixed(2)}%`;
}

function SparklinePlaceholder({ isPositive, gradientId }) {
  const strokeColor = isPositive ? "#1b6b4b" : "#2b5946";
  return (
    <div className="saved-card__chart" aria-hidden="true">
      <svg viewBox="0 0 320 96" className="saved-card__sparkline">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path
          d="M 4 82 Q 95 72, 180 56 T 316 28 L 316 92 L 4 92 Z"
          fill={`url(#${gradientId})`}
        />
        <path
          d="M 4 82 Q 95 72, 180 56 T 316 28"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function SavedAnalysisTable({
  analyses,
  onOpenFullAnalysis,
  onRequestDelete,
}) {
  return (
    <div className="saved-grid">
      {analyses.map((item, index) => {
        const inputs = item.inputs || {};
        const results = item.results || item.metrics || {};
        const prop = item.property || item.propertySnapshot || {};

        const cashFlow = pickFirstNumber(
          item.monthlyCashFlow,
          results.monthlyCashFlow,
          item.cashFlow,
          results.cashFlow
        );
        const hasCashFlow = cashFlow !== null;
        const isPositive = hasCashFlow ? cashFlow >= 0 : false;

        const badgeClass = isPositive
          ? "saved-badge saved-badge--positive"
          : "saved-badge saved-badge--negative";
        const badgeText = isPositive ? "תזרים חיובי" : "תזרים שלילי";

        const price = pickFirstNumber(
          inputs.purchasePrice,
          item.propertyPrice,
          item.price,
          item.purchasePrice,
          prop.purchasePrice,
          prop.price
        );

        const rent = pickFirstNumber(
          inputs.estimatedMonthlyRent,
          inputs.monthlyRent,
          inputs.rent,
          item.estimatedMonthlyRent,
          item.monthlyRent,
          item.rent,
          item.expectedRent,
          prop.estimatedMonthlyRent,
          prop.monthlyRent,
          prop.rent
        );

        const grossYield = pickFirstNumber(
          item.grossYield,
          results.grossYield,
          item.capRate,
          results.capRate,
          item.yield,
          results.yield
        );

        const scoreNum = pickFirstNumber(
          item.score,
          item.investmentScore,
          item.riskScore,
          results.score
        );
        const score = scoreNum !== null ? scoreNum : "—";

        const riskLevel =
          item.riskLevel ?? item.risk ?? results.riskLevel ?? results.risk ?? "";

        const cashFlowLabel = isPositive ? "יישאר בכל חודש" : "תוסיפו בכל חודש";
        const cashFlowDisplay = hasCashFlow
          ? formatCurrency(Math.abs(cashFlow))
          : "—";

        const cardTitle =
          item.propertyTitle ||
          item.propertyName ||
          prop.title ||
          prop.name ||
          item.title ||
          getPropertyDisplayName(item);

        const rawId = item._id ?? item.id ?? index;
        const gradientId = `savedSparkFill-${String(rawId).replace(
          /[^a-zA-Z0-9_-]/g,
          "_"
        )}`;

        return (
          <article key={item._id || item.id || index} className="saved-card">
            <div className="saved-card__header">
              <div>
                <h3 className="saved-card__title">{cardTitle}</h3>
                {price !== null && (
                  <div className="saved-card__price">
                    <span className="ltr-num">{formatCurrency(price)}</span>
                  </div>
                )}
              </div>
              <span className={badgeClass}>{badgeText}</span>
            </div>

            <SparklinePlaceholder
              isPositive={isPositive}
              gradientId={gradientId}
            />

            <div className="saved-card__rows">
              <div className="saved-card__row">
                <span>שכירות צפויה</span>
                <span className="ltr-num">{formatCurrency(rent)}</span>
              </div>
              <div className="saved-card__row">
                <span>תשואה ברוטו</span>
                <span className="ltr-num">{formatYield(grossYield)}</span>
              </div>
              {riskLevel && (
                <div className="saved-card__row">
                  <span>רמת סיכון</span>
                  <span>{RISK_LABELS[riskLevel] || riskLevel}</span>
                </div>
              )}
            </div>

            <div className="saved-card__summary">
              <div className="saved-card__score">
                <strong className="ltr-num">{score}</strong>
                <span>ציון</span>
              </div>
              <div className="saved-card__cashflow">
                <span>{cashFlowLabel}</span>
                <strong className="ltr-num">{cashFlowDisplay}</strong>
              </div>
            </div>

            <div className="saved-card__actions">
              <button
                type="button"
                className="saved-card__delete-btn"
                onClick={() => onRequestDelete(item)}
                aria-label="מחיקת ניתוח"
                title="מחיקה"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </button>

              <button
                type="button"
                className="saved-card__open-btn"
                onClick={() => onOpenFullAnalysis(item)}
              >
                ניתוח מלא
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}