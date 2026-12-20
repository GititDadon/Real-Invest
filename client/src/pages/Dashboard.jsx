import {
  useState,
  useEffect,
  useId,
} from 'react'

import { Link } from 'react-router-dom'

import {
  motion,
  useReducedMotion,
} from 'motion/react'

import {
  Building2,
  TrendingUp,
  KeyRound,
  Layers,
  Heart,
  ArrowLeft,
  Sun,
  Moon,
  Info,
  Wallet,
  Coins,
  Target,
} from 'lucide-react'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

import useAuth from '../hooks/useAuth'

import DashboardHero from '../components/dashboard/DashboardHero'
import AnimatedNumber from '../components/dashboard/AnimatedNumber'
import InvestmentMap from '../components/dashboard/InvestmentMap'

import { mockProperties } from '../data/mockProperties'
import { mockAnalyses } from '../data/mockAnalyses'

import '../styles/dashboard-premium.css'


/* ========================================
   1. Helpers
======================================== */

const average = values => {
  const valid = values.filter(Number.isFinite)

  return valid.length
    ? valid.reduce((sum, value) => sum + value, 0)
      / valid.length
    : null
}

const formatCurrency = value => {
  if (value == null) return '—'

  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(value)
}

const analysisByProperty = new Map(
  mockAnalyses.map(analysis => [
    analysis.propertyId,
    analysis,
  ])
)

const propertyImages = {
  p001: '/realvest-dashboard/ashkelon.jpg',
  p002: '/realvest-dashboard/beer-sheva.jpg',
  p003: '/realvest-dashboard/dimona.jpg',
}


/* ========================================
   2. Shared Motion Panel
======================================== */

function AnimatedPanel({
  children,
  className = '',
  delay = 0,
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.section
      className={`rvd-panel ${className}`}
      initial={
        reduceMotion
          ? false
          : {
              opacity: 0,
              y: 16,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.65,
        delay: reduceMotion ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.section>
  )
}


/* ========================================
   3. Metric Card
======================================== */

function MetricCard({
  icon: Icon,
  label,
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  index,
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.article
      className="rvd-metric-card"
      initial={
        reduceMotion
          ? false
          : {
              opacity: 0,
              y: 16,
              scale: 0.985,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.55,
        delay: reduceMotion ? 0 : index * 0.09,
        ease: [0.22, 1, 0.36, 1],
      }}
    >

      <div className="rvd-metric-icon">
        <Icon size={26} strokeWidth={1.6} />
      </div>

      <div className="rvd-metric-content">

        <strong className="rvd-metric-number">
          {value == null ? '—' : (
            <AnimatedNumber
              value={value}
              prefix={prefix}
              suffix={suffix}
              decimals={decimals}
            />
          )}
        </strong>

        <p>{label}</p>

      </div>

    </motion.article>
  )
}


/* ========================================
   4. Investment Metrics
======================================== */

function InvestmentMetrics({
  properties,
  analyses,
}) {
  const metrics = [
    {
      icon: Building2,
      label: 'נכסים זמינים במאגר',
      value: properties.length,
    },
    {
      icon: KeyRound,
      label: 'שכירות חודשית משוערת',
      value: average(
        analyses.map(item =>
          item.estimatedMonthlyRent
        )
      ),
      prefix: '₪ ',
    },
    {
      icon: Layers,
      label: 'מחיר נכס ממוצע',
      value: average(
        properties.map(item => item.price)
      ),
      prefix: '₪ ',
    },
    {
      icon: TrendingUp,
      label: 'תשואה ממוצעת ברוטו',
      value: average(
        analyses.map(item => item.grossYield)
      ),
      suffix: '%',
      decimals: 2,
    },
  ]

  return (
    <section
      className="rvd-metrics"
      aria-label="סקירת נתוני השקעה"
    >
      {metrics.map((metric, index) => (
        <MetricCard
          key={metric.label}
          {...metric}
          index={index}
        />
      ))}
    </section>
  )
}


/* ========================================
   5. Investment Forecast
======================================== */

function InvestmentChart({ properties }) {
  const [annualGrowth, setAnnualGrowth] =
    useState(3)

  const reduceMotion = useReducedMotion()
  const gradientId = useId()
  const selectId = useId()

  const averagePrice = average(
    properties.map(property => property.price)
  )

  const startYear = new Date().getFullYear()

  const chartData = Array.from(
    { length: 6 },
    (_, index) => {
      const multiplier = Math.pow(
        1 + annualGrowth / 100,
        index
      )

      return {
        year: String(startYear + index),

        growth: Number(
          ((multiplier - 1) * 100).toFixed(2)
        ),

        value: averagePrice == null
          ? null
          : Math.round(averagePrice * multiplier),
      }
    }
  )

  const finalGrowth =
    chartData[chartData.length - 1].growth

  return (
    <AnimatedPanel
      className="rvd-forecast"
      delay={0.15}
    >

      <div className="rvd-panel-heading">
        <Info size={17} />
        <h2>תרחיש עליית ערך ל־5 שנים</h2>
      </div>

      <div className="rvd-chart-controls">

        <label htmlFor={selectId}>
          הנחת צמיחה שנתית
        </label>

        <select
          id={selectId}
          value={annualGrowth}
          onChange={event =>
            setAnnualGrowth(
              Number(event.target.value)
            )
          }
        >
          <option value={-2}>פסימי · ‎-2%</option>
          <option value={0}>ללא צמיחה</option>
          <option value={3}>בסיסי · 3%</option>
          <option value={5}>אופטימי · 5%</option>
        </select>

        <span
          className={`rvd-chart-result ${
            finalGrowth < 0 ? 'is-negative' : ''
          }`}
        >
          <AnimatedNumber
            value={finalGrowth}
            prefix={finalGrowth > 0 ? '+' : ''}
            suffix="%"
            decimals={1}
          />
        </span>

      </div>

      <div className="rvd-chart-container" dir="ltr">

        <ResponsiveContainer
          width="100%"
          height="100%"
        >

          <AreaChart
            data={chartData}
            margin={{
              top: 12,
              right: 12,
              left: -12,
              bottom: 0,
            }}
          >

            <defs>
              <linearGradient
                id={gradientId}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="var(--rvd-green)"
                  stopOpacity={0.25}
                />

                <stop
                  offset="100%"
                  stopColor="var(--rvd-green)"
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              vertical={false}
              stroke="var(--rvd-line)"
              strokeOpacity={0.7}
              strokeDasharray="3 4"
            />

            <XAxis
              dataKey="year"
              stroke="var(--rvd-muted)"
              tickLine={false}
              axisLine={false}
              fontSize={11}
            />

            <YAxis
              stroke="var(--rvd-muted)"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              tickFormatter={value => `${value}%`}
            />

            <Tooltip
              contentStyle={{
                background: 'var(--rvd-panel)',
                border: '1px solid var(--rvd-line)',
                borderRadius: 12,
                color: 'var(--rvd-text)',
                boxShadow: 'var(--rvd-shadow)',
              }}
              formatter={(value, name, item) => [
                `${value}% · ${formatCurrency(
                  item.payload.value
                )}`,
                'שינוי מצטבר משוער',
              ]}
            />

            <Area
              type="monotone"
              dataKey="growth"
              stroke="var(--rvd-green)"
              strokeWidth={2.2}
              fill={`url(#${gradientId})`}
              isAnimationActive={!reduceMotion}
              animationDuration={1100}
              animationEasing="ease-out"
              dot={{
                r: 3,
                fill: 'var(--rvd-panel)',
                stroke: 'var(--rvd-green)',
                strokeWidth: 1.5,
              }}
              activeDot={{
                r: 5,
                fill: 'var(--rvd-green)',
                stroke: 'var(--rvd-panel)',
                strokeWidth: 2,
              }}
            />

          </AreaChart>

        </ResponsiveContainer>

      </div>

      <p className="rvd-panel-note">
        תרחיש להמחשה לפי הנחת צמיחה קבועה,
        לא תחזית שוק.
      </p>

    </AnimatedPanel>
  )
}


/* ========================================
   6. Investment Breakdown
======================================== */

function InvestmentBreakdown({ analyses }) {
  const reduceMotion = useReducedMotion()

  const gradientId = useId()

  const rent = average(
    analyses.map(item =>
      item.estimatedMonthlyRent
    )
  )

  const expenses = average(
    analyses.map(item =>
      item.monthlyOperatingExpenses
    )
  )

  const grossYield = average(
    analyses.map(item => item.grossYield)
  )

  const netRent =
    rent == null || expenses == null
      ? null
      : rent - expenses

  const hasData =
    rent > 0 && expenses != null

  const chartData = hasData
    ? [
        {
          name: 'הכנסה לאחר הוצאות',
          value: Math.max(netRent, 0),
        },
        {
          name: 'הוצאות תפעול',
          value: Math.max(
            0,
            Math.min(expenses, rent)
          ),
        },
      ].filter(item => item.value > 0)
    : [
        {
          name: 'ללא נתונים',
          value: 1,
        },
      ]

  const rows = [
    {
      icon: Coins,
      label: 'שכירות ברוטו',
      value: rent,
    },
    {
      icon: Wallet,
      label: 'הוצאות תפעול',
      value: expenses,
    },
    {
      icon: Target,
      label: 'הכנסה לפני מימון',
      value: netRent,
    },
  ]

  return (
    <AnimatedPanel
      className="rvd-breakdown"
      delay={0.1}
    >

      <div className="rvd-panel-heading">
        <Info size={17} />
        <h2>סקירת תשואה והכנסות</h2>
      </div>

      <div className="rvd-breakdown-content">

        <div className="rvd-breakdown-rows">

          {rows.map(({ icon: Icon, label, value }) => (
            <div
              className="rvd-breakdown-row"
              key={label}
            >
              <Icon size={17} />

              <span>{label}</span>

              <strong dir="ltr">
                {formatCurrency(value)}
              </strong>

            </div>
          ))}

        </div>

        <div className="rvd-donut">

          <ResponsiveContainer
            width="100%"
            height="100%"
          >

            <PieChart>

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
                    stopColor="var(--rvd-green)"
                  />

                  <stop
                    offset="100%"
                    stopColor="var(--rvd-sage)"
                  />
                </linearGradient>
              </defs>

              <Pie
                data={chartData}
                dataKey="value"
                innerRadius="76%"
                outerRadius="94%"
                startAngle={90}
                endAngle={-270}
                paddingAngle={2}
                cornerRadius={7}
                stroke="none"
                isAnimationActive={!reduceMotion}
                animationDuration={1200}
              >
                {chartData.map(item => (
                  <Cell
                    key={item.name}
                    fill={
                      hasData &&
                      item.name === 'הכנסה לאחר הוצאות'
                        ? `url(#${gradientId})`
                        : 'var(--rvd-ring-track)'
                    }
                  />
                ))}
              </Pie>

              <Tooltip
                formatter={value =>
                  hasData
                    ? formatCurrency(value)
                    : 'ללא נתונים'
                }
              />

            </PieChart>

          </ResponsiveContainer>

          <div className="rvd-donut-center">

            <strong>
              {grossYield == null ? '—' : (
                <AnimatedNumber
                  value={grossYield}
                  suffix="%"
                  decimals={2}
                />
              )}
            </strong>

            <span>תשואה ברוטו</span>

          </div>

        </div>

      </div>

      <p className="rvd-panel-note">
        הטבעת מציגה את חלוקת השכירות והוצאות
        התפעול, לפני מימון.
      </p>

    </AnimatedPanel>
  )
}


/* ========================================
   7. Property Card
======================================== */

function PropertyCard({
  property,
  budget,
  isFavorite,
  onToggleFavorite,
  index,
}) {
  const reduceMotion = useReducedMotion()

  const [imageFailed, setImageFailed] =
    useState(false)

  const analysis = analysisByProperty.get(
    property._id
  )

  const withinBudget =
    Number(budget) > 0 &&
    property.price <= Number(budget)

  const imageSource =
    property.imageUrl ||
    propertyImages[property._id]

  return (
    <motion.article
      layout={!reduceMotion}
      className="rvd-property-card"
      initial={
        reduceMotion
          ? false
          : {
              opacity: 0,
              y: 14,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.5,
        delay: reduceMotion ? 0 : index * 0.08,
      }}
    >

      <div className="rvd-property-image">

        {imageSource && !imageFailed ? (
          <img
            src={imageSource}
            alt={`המחשה אדריכלית של נכס ב${property.city}`}
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="rvd-property-placeholder">
            <Building2 size={34} />
            <span>תמונה טרם נוספה</span>
          </div>
        )}

        <span className="rvd-property-badge">
          {withinBudget
            ? 'בתקציב שלך'
            : 'נכס להשקעה'}
        </span>

        <motion.button
          type="button"
          className={`rvd-favorite ${
            isFavorite ? 'is-favorite' : ''
          }`}
          aria-pressed={isFavorite}
          aria-label={`סימון נכס ב${property.city}`}
          title="סימון מקומי בדשבורד"
          onClick={() =>
            onToggleFavorite(property._id)
          }
          whileTap={
            reduceMotion
              ? undefined
              : { scale: 0.8 }
          }
        >
          <Heart
            size={18}
            fill={isFavorite ? 'currentColor' : 'none'}
          />
        </motion.button>

        {imageSource && !imageFailed && (
          <span className="rvd-image-caption">
            תמונת המחשה
          </span>
        )}

      </div>

      <div className="rvd-property-body">

        <h3>
          {property.city} – {property.neighborhood}
        </h3>

        <div className="rvd-property-stats">

          <div>
            <strong dir="ltr">
              {formatCurrency(property.price)}
            </strong>
            <span>מחיר נכס</span>
          </div>

          <div>
            <strong dir="ltr">
              {formatCurrency(
                analysis?.estimatedMonthlyRent
              )}
            </strong>
            <span>שכירות צפויה</span>
          </div>

          <div>
            <strong dir="ltr">
              {analysis &&
               Number.isFinite(analysis.grossYield)
                ? `${analysis.grossYield.toFixed(2)}%`
                : '—'}
            </strong>
            <span>תשואה ברוטו</span>
          </div>

        </div>

      </div>

    </motion.article>
  )
}


/* ========================================
   8. Dashboard Page
======================================== */

export default function Dashboard() {
  const { user } = useAuth()

  const investorProfile =
    user?.investorProfile || {}

  const [query, setQuery] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [activeFilter, setActiveFilter] =
    useState('all')

  const [selectedCity, setSelectedCity] =
    useState('')

  const [favorites, setFavorites] =
    useState([])


  /* Theme */

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(
        'realvest-theme-v2'
      ) === 'dark'
        ? 'dark'
        : 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(
        'realvest-theme-v2',
        theme
      )
    } catch {
      // The theme still works without storage.
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme(previous =>
      previous === 'light' ? 'dark' : 'light'
    )
  }


  /* Favorites */

  const toggleFavorite = propertyId => {
    setFavorites(previous =>
      previous.includes(propertyId)
        ? previous.filter(
            id => id !== propertyId
          )
        : [...previous, propertyId]
    )
  }


  /* Filters */

  const clearFilters = () => {
    setQuery('')
    setSearchQuery('')
    setSelectedCity('')
    setActiveFilter('all')
  }

  const filteredProperties =
    mockProperties.filter(property => {

      const searchableText = [
        property.city,
        property.neighborhood,
        property.address,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('he')

      const matchesSearch =
        !searchQuery ||
        searchableText.includes(
          searchQuery.toLocaleLowerCase('he')
        )

      const matchesCity =
        !selectedCity ||
        property.city === selectedCity

      const budget =
        Number(investorProfile.budget)

      const matchesBudget =
        activeFilter !== 'budget' ||
        (
          budget > 0 &&
          property.price <= budget
        )

      const preferredCities =
        investorProfile.preferredCities || []

      const matchesPreference =
        activeFilter !== 'preferred' ||
        preferredCities.includes(property.city)

      return (
        matchesSearch &&
        matchesCity &&
        matchesBudget &&
        matchesPreference
      )
    })

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(selectedCity) ||
    activeFilter !== 'all'


  /* Render */

  return (
    <div
      className="rvd-dashboard"
      data-rvd-theme={theme}
      dir="rtl"
    >

      <div className="rvd-topbar">

        <div className="rvd-topbar-caption">

          <span className="rvd-live-dot" />

          סביבת ההשקעות שלי

          <span className="rvd-demo-label">
            נתוני דמה
          </span>

        </div>

        <button
          type="button"
          className="rvd-theme-toggle"
          onClick={toggleTheme}
          aria-label={
            theme === 'light'
              ? 'מעבר למצב כהה'
              : 'מעבר למצב בהיר'
          }
          title={
            theme === 'light'
              ? 'מצב כהה'
              : 'מצב בהיר'
          }
        >
          {theme === 'light'
            ? <Moon size={19} />
            : <Sun size={19} />}
        </button>

      </div>

      <DashboardHero
        query={query}
        onQueryChange={setQuery}
        onSearch={setSearchQuery}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />

      <InvestmentMetrics
        properties={mockProperties}
        analyses={mockAnalyses}
      />

      <div className="rvd-workspace">

        <InvestmentMap
          properties={mockProperties}
          analyses={mockAnalyses}
          selectedCity={selectedCity}
          onSelectCity={setSelectedCity}
        />

        <div className="rvd-insights">

          <div className="rvd-charts-grid">

            <InvestmentBreakdown
              analyses={mockAnalyses}
            />

            <InvestmentChart
              properties={mockProperties}
            />

          </div>

          <AnimatedPanel
            className="rvd-properties"
            delay={0.2}
          >

            <div id="rvd-properties">

              <div className="rvd-properties-heading">

                <div className="rvd-panel-heading">

                  <Building2 size={19} />

                  <h2>הזדמנויות השקעה</h2>

                  <span className="rvd-result-count">
                    {filteredProperties.length}
                  </span>

                </div>

                <Link
                  to="/properties"
                  className="rvd-view-all"
                >
                  צפה בהכל
                  <ArrowLeft size={16} />
                </Link>

              </div>

              {hasActiveFilters && (
                <div className="rvd-active-filters">

                  <span>
                    {searchQuery &&
                      `חיפוש: ${searchQuery} `}

                    {selectedCity &&
                      `עיר: ${selectedCity} `}

                    {activeFilter === 'budget' &&
                      'בתקציב שלי'}

                    {activeFilter === 'preferred' &&
                      'ערים מועדפות'}
                  </span>

                  <button
                    type="button"
                    onClick={clearFilters}
                  >
                    ניקוי סינון
                  </button>

                </div>
              )}

              <div
                className="rvd-sr-only"
                role="status"
              >
                נמצאו {filteredProperties.length} נכסים
              </div>

              {filteredProperties.length > 0 ? (
                <div className="rvd-properties-grid">

                  {filteredProperties.map(
                    (property, index) => (
                      <PropertyCard
                        key={property._id}
                        property={property}
                        budget={investorProfile.budget}
                        index={index}
                        isFavorite={
                          favorites.includes(property._id)
                        }
                        onToggleFavorite={toggleFavorite}
                      />
                    )
                  )}

                </div>
              ) : (
                <div className="rvd-empty">

                  <Building2 size={34} />

                  <h3>לא נמצאו נכסים מתאימים</h3>

                  <p>
                    נסו לשנות את החיפוש או
                    את הגדרות פרופיל המשקיע.
                  </p>

                  <button
                    type="button"
                    onClick={clearFilters}
                  >
                    הצגת כל הנכסים
                  </button>

                </div>
              )}

            </div>

          </AnimatedPanel>

        </div>

      </div>

    </div>
  )
}