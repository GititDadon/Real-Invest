import { Outlet } from 'react-router-dom'
import Logo from '../common/Logo'

export default function PublicLayout() {
  return (
    <div className="public-layout">

      <aside className="public-brand-panel">

        <Logo />

        <div className="public-brand-content">
          <h1>
            השקעות חכמות מתחילות בהחלטות נכונות.
          </h1>

          <p>
            ניתוח, השוואה והערכת כדאיות של
            השקעות נדל״ן במקום אחד.
          </p>

          <div className="brand-chart">

            <svg
              viewBox="0 0 360 180"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="chartGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#E6D2BC"
                    stopOpacity="0.24"
                  />

                  <stop
                    offset="100%"
                    stopColor="#E6D2BC"
                    stopOpacity="0"
                  />
                </linearGradient>
              </defs>

              {/* Grid lines */}

              {[25, 60, 95, 130, 165].map(y => (
                <line
                  key={y}
                  x1="0"
                  x2="360"
                  y1={y}
                  y2={y}
                  stroke="white"
                  strokeOpacity=".1"
                  strokeDasharray="4 5"
                />
              ))}

              {/* Animated bars */}

              {[32, 49, 44, 72, 85, 77, 112, 138, 152]
                .map((height, index) => (
                  <rect
                    key={index}
                    className="chart-bar"
                    x={index * 40 + 8}
                    y={170 - height}
                    width="19"
                    height={height}
                    rx="3"
                    style={{
                      animationDelay: `${1 + index * 0.12}s`
                    }}
                  />
                ))}

              {/* Gradient area */}

              <path
                className="chart-area"
                d="M0 153 L40 134 L80 142 L120 110
                   L160 117 L200 80 L240 87 L280 42
                   L320 48 L360 8 V170 H0Z"
                fill="url(#chartGradient)"
              />

              {/* Animated line */}

              <path
                className="chart-line"
                d="M0 153 L40 134 L80 142 L120 110
                   L160 117 L200 80 L240 87 L280 42
                   L320 48 L360 8"
                pathLength="1"
                fill="none"
                stroke="#E6D2BC"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Animated points */}

              {[
                [80, 142],
                [160, 117],
                [240, 87],
                [320, 48],
                [358, 8]
              ].map(([x, y], index) => (
                <circle
                  key={index}
                  className="chart-point"
                  cx={x}
                  cy={y}
                  r="3.5"
                  fill="#E6D2BC"
                  style={{
                    animationDelay: `${1.5 + index * 0.4}s`
                  }}
                />
              ))}

            </svg>

            <span className="chart-caption">
              DATA · INSIGHTS · INVESTMENTS
            </span>

          </div>
        </div>

        <span className="public-footer">
          RealVest © 2026
        </span>

      </aside>

      <main className="public-main">
        <div className="public-content">
          <Outlet />
        </div>
      </main>

    </div>
  )
}