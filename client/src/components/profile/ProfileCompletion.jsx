// A ring of 60 fine ticks; the share that is lit is the completion
const TICKS = Array.from({ length: 60 }, (_, i) => {
  const angle = (i / 60) * Math.PI * 2 - Math.PI / 2
  const inner = i % 5 === 0 ? 72 : 78
  return {
    x1: 100 + Math.cos(angle) * inner,
    y1: 100 + Math.sin(angle) * inner,
    x2: 100 + Math.cos(angle) * 94,
    y2: 100 + Math.sin(angle) * 94,
  }
})

export default function ProfileCompletion({ completion }) {
  const lit = Math.round((completion / 100) * TICKS.length)

  return (
    <div
      className="pf-ring"
      role="progressbar"
      aria-label="שלמות פרופיל המשקיע"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={completion}
    >
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {TICKS.map((tick, i) => (
          <line
            key={i}
            {...tick}
            className={i < lit ? 'is-on' : undefined}
          />
        ))}
      </svg>

      <strong>{completion}%</strong>
    </div>
  )
}
