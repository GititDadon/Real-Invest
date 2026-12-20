import { useId } from 'react'
import { MapPin, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

const cities = [
  {
    name: 'אשקלון',
    x: 105,
    y: 230,
    side: 'left',
  },
  {
    name: 'באר שבע',
    x: 119,
    y: 295,
    side: 'right',
  },
  {
    name: 'דימונה',
    x: 153,
    y: 327,
    side: 'right',
  },
]

export default function InvestmentMap({
  properties,
  analyses,
  selectedCity,
  onSelectCity,
}) {
  const gradientId = useId()
  const reduceMotion = useReducedMotion()

  const getCityData = city => {
    const cityProperties = properties.filter(
      property => property.city === city
    )

    const propertyIds = new Set(
      cityProperties.map(property => property._id)
    )

    const yields = analyses
      .filter(analysis =>
        propertyIds.has(analysis.propertyId)
      )
      .map(analysis => analysis.grossYield)
      .filter(Number.isFinite)

    const averageYield = yields.length
      ? yields.reduce(
          (sum, value) => sum + value,
          0
        ) / yields.length
      : null

    return {
      count: cityProperties.length,
      averageYield,
    }
  }

  return (
    <motion.section
      className="rvd-panel rvd-map-panel"
      initial={
        reduceMotion
          ? false
          : { opacity: 0, y: 14 }
      }
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.65,
        ease: [0.22, 1, 0.36, 1],
      }}
    >

      <div className="rvd-panel-heading">
        <MapPin size={18} />

        <h2>הזדמנויות לפי אזור</h2>
      </div>

      <div className="rvd-map-canvas">

        <svg
          viewBox="0 0 290 440"
          className="rvd-map-svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="var(--rvd-map-fill)"
              />

              <stop
                offset="100%"
                stopColor="var(--rvd-map-fill-end)"
              />
            </linearGradient>
          </defs>

          <path
            d="
              M215 16
              L234 8 246 25 238 57
              L221 87 219 110 201 128
              L206 152 183 181 177 211
              L190 243 181 264 176 303
              L155 346 145 386 129 425
              L111 394 94 356 77 316
              L55 285 72 259 91 228
              L112 185 135 151 151 118
              L168 81 185 63 190 34 Z
            "
            fill={`url(#${gradientId})`}
            stroke="var(--rvd-map-border)"
            strokeWidth="1.2"
          />

          <g className="rvd-map-roads">

            <path d="M215 30L180 95L160 165L105 230L119 295L129 425" />

            <path d="M168 81L201 128L183 181L153 327" />

            <path d="M91 228L177 211M77 316L176 303" />

            <path d="M135 151L206 152M112 185L183 181" />

            <path d="M94 356L155 346" />

          </g>
        </svg>

        {cities.map((city, index) => {
          const data = getCityData(city.name)

          const isSelected =
            selectedCity === city.name

          return (
            <motion.button
              key={city.name}
              type="button"
              className={[
                'rvd-map-marker',
                `marker-${city.side}`,
                isSelected ? 'is-selected' : '',
              ].join(' ')}
              style={{
                left: `${city.x / 290 * 100}%`,
                top: `${city.y / 440 * 100}%`,
              }}
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0 }
              }
              animate={{ opacity: 1 }}
              transition={{
                duration: reduceMotion ? 0 : 0.4,
                delay: reduceMotion ? 0 : index * 0.15,
              }}
              aria-pressed={isSelected}
              aria-label={`סינון נכסים בעיר ${city.name}`}
              onClick={() =>
                onSelectCity(
                  isSelected ? '' : city.name
                )
              }
            >

              <span className="rvd-marker-dot" />

              <span className="rvd-marker-label">

                <strong>{city.name}</strong>

                <small>
                  {data.averageYield == null
                    ? `${data.count} נכסים`
                    : `${data.averageYield.toFixed(2)}% תשואה`}
                </small>

              </span>

            </motion.button>
          )
        })}

      </div>

      {selectedCity && (
        <button
          type="button"
          className="rvd-clear-map"
          onClick={() => onSelectCity('')}
        >
          <X size={14} />
          ביטול בחירת עיר
        </button>
      )}

      <p className="rvd-panel-note">
        מפה סכמטית · נתוני המחשה
      </p>

    </motion.section>
  )
}