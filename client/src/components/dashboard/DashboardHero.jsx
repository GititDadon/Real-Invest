import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'

import {
  Search,
  MapPin,
  Building2,
  Wallet,
  Pause,
  Play,
} from 'lucide-react'

const filters = [
  {
    id: 'all',
    label: 'כל הנכסים',
    icon: Building2,
  },
  {
    id: 'budget',
    label: 'בתקציב שלי',
    icon: Wallet,
  },
  {
    id: 'preferred',
    label: 'ערים מועדפות',
    icon: MapPin,
  },
]

export default function DashboardHero({
  query,
  onQueryChange,
  onSearch,
  activeFilter,
  onFilterChange,
}) {
  const reduceMotion = useReducedMotion()

  const videoRef = useRef(null)

  const [isPlaying, setIsPlaying] = useState(false)

  const [videoFailed, setVideoFailed] = useState(false)

  useEffect(() => {
    const video = videoRef.current

    if (!video) return

    if (reduceMotion) {
      video.pause()
    } else {
      video.play().catch(() => {
        setIsPlaying(false)
      })
    }
  }, [reduceMotion])

  const toggleVideo = async () => {
    const video = videoRef.current

    if (!video) return

    if (video.paused) {
      try {
        await video.play()
      } catch {
        setIsPlaying(false)
      }
    } else {
      video.pause()
    }
  }

  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.1,
      },
    },
  }

  const itemVariants = {
    hidden: {
      opacity: 0,
      y: reduceMotion ? 0 : 12,
    },

    visible: {
      opacity: 1,
      y: 0,

      transition: {
        duration: reduceMotion ? 0 : 0.65,
        ease: [0.22, 1, 0.36, 1],
      },
    },
  }

  const handleSubmit = event => {
    event.preventDefault()
    onSearch(query.trim())
  }

  return (
    <section className="rvd-hero">

      {/* Architectural Video */}

      <div
        className="rvd-hero-media"
        aria-hidden="true"
      >
        <video
          ref={videoRef}
          className="rvd-hero-video"
          src="/realvest-dashboard/hero-light.mp4"
          autoPlay={!reduceMotion}
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            setVideoFailed(true)
            setIsPlaying(false)
          }}
        />
      </div>

      {/* Gradient Layer */}

      <div
        className="rvd-hero-overlay"
        aria-hidden="true"
      />

      {/* Main Content */}

      <motion.div
        className="rvd-hero-content"
        variants={containerVariants}
        initial={reduceMotion ? false : 'hidden'}
        animate="visible"
      >

        <motion.div
          className="rvd-hero-eyebrow"
          variants={itemVariants}
        >
          <span />
          REAL ESTATE INTELLIGENCE
        </motion.div>

        <motion.h1 variants={itemVariants}>

          לראות מעבר לנכס.

          <span className="rvd-hero-second-line">
            להשקיע מתוך ידע.
          </span>

        </motion.h1>

        <motion.p variants={itemVariants}>
          איתור נכסים, ניתוח נתונים וקבלת
          החלטות השקעה מושכלות.
        </motion.p>

        {/* Search */}

        <motion.form
          className="rvd-search"
          onSubmit={handleSubmit}
          variants={itemVariants}
          role="search"
        >

          <MapPin
            size={19}
            className="rvd-search-location"
            aria-hidden="true"
          />

          <input
            type="search"
            value={query}
            onChange={event =>
              onQueryChange(event.target.value)
            }
            placeholder="חפשו עיר, שכונה או נכס..."
            aria-label="חיפוש נכסים"
          />

          <motion.button
            type="submit"
            className="rvd-search-button"
            aria-label="חיפוש"
            whileTap={
              reduceMotion
                ? undefined
                : { scale: 0.96 }
            }
          >
            <Search size={20} />
          </motion.button>

        </motion.form>

        {/* Quick Filters */}

        <motion.div
          className="rvd-quick-filters"
          variants={itemVariants}
        >

          {filters.map(({ id, label, icon: Icon }) => (

            <motion.button
              key={id}
              type="button"
              className={`rvd-filter ${
                activeFilter === id
                  ? 'is-active'
                  : ''
              }`}
              aria-pressed={activeFilter === id}
              onClick={() => onFilterChange(id)}
              whileHover={
                reduceMotion
                  ? undefined
                  : { y: -2 }
              }
              whileTap={
                reduceMotion
                  ? undefined
                  : { scale: 0.97 }
              }
            >
              <Icon size={16} />
              {label}
            </motion.button>

          ))}

        </motion.div>

      </motion.div>

      {/* Video Controls */}

      {!videoFailed && (
        <button
          type="button"
          className="rvd-video-control"
          onClick={toggleVideo}
          aria-label={
            isPlaying
              ? 'עצירת הסרטון'
              : 'הפעלת הסרטון'
          }
        >
          {isPlaying
            ? <Pause size={15} />
            : <Play size={15} />}
        </button>
      )}

    </section>
  )
}