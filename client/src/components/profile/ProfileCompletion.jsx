export default function ProfileCompletion({ completion }) {
  const radius = 42
  const circumference = 2 * Math.PI * radius

  const offset =
    circumference - (completion / 100) * circumference

  return (
    <div
      className="completion-ring"
      role="progressbar"
      aria-label="שלמות פרופיל המשקיע"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={completion}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">

        <circle
          className="completion-track"
          cx="50"
          cy="50"
          r={radius}
        />

        <circle
          className="completion-progress"
          cx="50"
          cy="50"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
        />

      </svg>

      <div className="completion-value">
        <strong>{completion}%</strong>
        <span>COMPLETE</span>
      </div>

    </div>
  )
}