import { useState, useRef, useEffect } from "react";

const RISK_OPTIONS = [
  { value: "all", label: "כל רמות הסיכון", color: "#4b5563", bg: "#f3f4f6" },
  { value: "low", label: "סיכון נמוך", color: "#15803d", bg: "#dcfce7" },
  { value: "medium", label: "סיכון בינוני", color: "#b45309", bg: "#fef3c7" },
  { value: "high", label: "סיכון גבוה", color: "#b91c1c", bg: "#fee2e2" },
];

export function SavedRowActions({ onView, onFullAnalysis, onDelete }) {
  return (
    <div className="saved-actions-group" dir="rtl">
      <button
        type="button"
        className="saved-icon-btn saved-icon-btn--view"
        onClick={onView}
        aria-label="צפייה"
        title="צפייה"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      <button
        type="button"
        className="saved-icon-btn saved-icon-btn--analysis"
        onClick={onFullAnalysis}
        aria-label="ניתוח מלא"
        title="ניתוח מלא"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 3v18h18" />
          <path d="M18 9l-5 5-3-3-4 4" />
        </svg>
        <span className="saved-full-analysis-label">ניתוח מלא</span>
      </button>

      <button
        type="button"
        className="saved-icon-btn saved-icon-btn--delete"
        onClick={onDelete}
        aria-label="מחיקה"
        title="מחיקה"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6M14 11v6" />
          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </svg>
      </button>
    </div>
  );
}

export function RiskFilterDropdown({ value = "all", onChange }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  const selected =
    RISK_OPTIONS.find((opt) => opt.value === value) || RISK_OPTIONS[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="risk-dropdown" ref={wrapperRef} dir="rtl">
      <button
        type="button"
        className="risk-dropdown__trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="risk-dropdown__current">
          <span
            className="risk-dot"
            style={{ backgroundColor: selected.color }}
          />
          <span>{selected.label}</span>
        </span>
        <span className="risk-dropdown__chevron">▾</span>
      </button>

      {open && (
        <ul className="risk-dropdown__menu" role="listbox">
          {RISK_OPTIONS.map((opt) => {
            const isSelected = opt.value === selected.value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  className={`risk-dropdown__item ${isSelected ? "is-selected" : ""}`}
                  style={{
                    "--risk-color": opt.color,
                    "--risk-bg": opt.bg,
                  }}
                  onClick={() => {
                    onChange?.(opt.value);
                    setOpen(false);
                  }}
                >
                  <span
                    className="risk-dot"
                    style={{ backgroundColor: opt.color }}
                  />
                  <span>{opt.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}