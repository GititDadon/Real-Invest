export default function Logo({ light = false }) {
  return (
    <div className={`rv-logo ${light ? 'rv-logo-light' : ''}`}>
      <svg
        width="38"
        height="44"
        viewBox="0 0 40 44"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 40V23L12 17V40H3Z"
          fill="currentColor"
          opacity=".65"
        />
        <path
          d="M16 40V11L25 4V40H16Z"
          fill="currentColor"
        />
        <path
          d="M29 40V12L37 18V40H29Z"
          fill="currentColor"
          opacity=".8"
        />
      </svg>

      <div>
        <span className="rv-logo-name">RealVest</span>
        <span className="rv-logo-tagline">
          נדל״ן · השקעות · ניתוחים
        </span>
      </div>
    </div>
  )
}