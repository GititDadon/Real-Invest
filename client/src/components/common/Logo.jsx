export default function Logo({ variant = 'dark' }) {
  return (
    <div
      className={`rv-brand rv-brand--${variant}`}
      aria-label="RealVest"
    >
      <svg
        className="rv-brand-symbol"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 54V27L20 17V54Z"
          fill="currentColor"
          opacity=".75"
        />

        <path
          d="M25 54V15L40 5V54Z"
          fill="currentColor"
        />

        <path
          d="M45 54V22L59 12V54Z"
          fill="currentColor"
          opacity=".85"
        />

        <path
          d="M5 60H59"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>

      <div className="rv-brand-text">
        <span className="rv-brand-name">
          Real<span>Vest</span>
        </span>

        <span className="rv-brand-tagline">
          INVEST WITH CLARITY
        </span>
      </div>
    </div>
  )
}