import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight,
  Building2,
  Calculator,
  History,
  LayoutDashboard,
  Menu,
  UserRound,
  X,
} from 'lucide-react'
import Logo from '../common/Logo'
import UserMenu from './UserMenu'
import useAuth from '../../hooks/useAuth'
import { missingRequired, PROFILE_REQUIRED_EVENT } from '../profile/profileDraft'

// The pages in the bar (the profile is in the account menu)
const LINKS = [
  { label: 'דשבורד', path: '/dashboard', icon: LayoutDashboard },
  { label: 'מאגר נכסים', path: '/properties', icon: Building2 },
  { label: 'ניתוח השקעה', path: '/analysis', icon: Calculator },
  { label: 'השוואת נכסים', path: '/compare', icon: ArrowLeftRight },
  { label: 'היסטוריית ניתוחים', path: '/saved', icon: History },
]
// On a narrow screen the menu lists the profile too
const MENU_LINKS = [
  ...LINKS,
  { label: 'פרופיל משקיע', path: '/profile', icon: UserRound },
]

/**
 * The top bar: the logo, the pages with a line under the current one, and
 * the account menu. Under 1000px the pages move into a menu (☰).
 */
export default function TopNav() {
  const { pathname } = useLocation()
  const linksRef = useRef(null)
  const [line, setLine] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const { user } = useAuth()

  // Until the required profile fields are saved, the other pages are locked:
  // a press stays on the profile and points at what is missing
  // (nothing is locked while the account is still loading)
  const locked = Boolean(user) && missingRequired(user.investorProfile).length > 0
  const lockProps = (path) =>
    locked && path !== '/profile'
      ? {
          'aria-disabled': true,
          title: 'יש להשלים את שדות החובה בפרופיל',
          onClick: (event) => {
            event.preventDefault()
            setMenuOpen(false)
            window.dispatchEvent(new Event(PROFILE_REQUIRED_EVENT))
          },
        }
      : {}
  const lockedClass = (path) => (locked && path !== '/profile' ? ' is-locked' : '')

  // The line under the current page: it slides from page to page, and
  // appears in place on the first render (no slide from nowhere)
  const placeLine = useCallback(() => {
    const active = linksRef.current?.querySelector('.tn-link.active')
    if (!active) {
      setLine(null)
      return
    }
    setLine((previous) => ({
      left: active.offsetLeft,
      width: active.offsetWidth,
      animate: Boolean(previous),
    }))
  }, [])

  useLayoutEffect(() => {
    placeLine()
  }, [pathname, placeLine])

  useEffect(() => {
    window.addEventListener('resize', placeLine)
    // The font may arrive after the first render and change the widths
    document.fonts?.ready.then(placeLine)
    return () => window.removeEventListener('resize', placeLine)
  }, [placeLine])

  // The narrow-screen menu closes on a choice, a click outside or Escape
  useEffect(() => {
    if (!menuOpen) return
    const handleClickOutside = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen])

  return (
    <header className="tn-bar">
      <div className="tn-inner">
        <div className="tn-menu" ref={menuRef}>
          <button
            type="button"
            className="tn-menu-btn"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="tn-menu-list"
            aria-label={menuOpen ? 'סגירת התפריט' : 'פתיחת התפריט'}
          >
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>

          {menuOpen && (
            <nav className="tn-menu-list" id="tn-menu-list" aria-label="ניווט ראשי">
              {MENU_LINKS.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  className={({ isActive }) => `tn-menu-link ${isActive ? 'active' : ''}${lockedClass(path)}`}
                  onClick={() => setMenuOpen(false)}
                  {...lockProps(path)}
                >
                  <Icon size={19} aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>

        <Link
          to="/dashboard"
          className={`tn-brand${lockedClass('/dashboard')}`}
          aria-label="RealVest, לדשבורד"
          {...lockProps('/dashboard')}
        >
          <Logo variant="light" />
        </Link>

        <nav className="tn-links" ref={linksRef} aria-label="ניווט ראשי">
          {LINKS.map(({ label, path }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) => `tn-link ${isActive ? 'active' : ''}${lockedClass(path)}`}
              {...lockProps(path)}
            >
              {label}
            </NavLink>
          ))}
          {line && (
            <span
              className={`tn-line ${line.animate ? 'is-animated' : ''}`}
              style={{ left: line.left, width: line.width }}
              aria-hidden="true"
            />
          )}
        </nav>

        <UserMenu />
      </div>
    </header>
  )
}
