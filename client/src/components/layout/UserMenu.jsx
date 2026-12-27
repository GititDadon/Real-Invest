import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import useAuth from '../../hooks/useAuth'

/**
 * The account menu: avatar, name and a menu with the profile and logout.
 * The same menu as in Navbar, with the same dropdown classes (layout.css);
 * the top bar styles its trigger (topnav.css).
 */
export default function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const triggerRef = useRef(null)

  const fullName = user?.fullName || 'משתמש אורח'
  const email = user?.email || 'לא מחובר'
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()

  // Closes on a click outside the menu, or on Escape
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const goTo = (path, options) => {
    setIsOpen(false)
    navigate(path, options)
  }

  const handleLogout = () => {
    setIsOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="user-menu-wrapper tn-user" ref={menuRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`user-menu-trigger tn-user-trigger ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'tn-user-dropdown' : undefined}
        aria-label="תפריט החשבון שלי"
      >
        <span className="tn-avatar">
          {user ? initials : <UserRound size={16} aria-hidden="true" />}
        </span>
        <span className="tn-user-name">{fullName}</span>
        <ChevronDown size={15} className="user-chevron" aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="user-dropdown" id="tn-user-dropdown">
          <div className="dropdown-header">
            <div className="dropdown-avatar">
              {user ? initials : <UserRound size={22} />}
            </div>
            <div className="dropdown-user-info">
              <strong>{fullName}</strong>
              <span dir="ltr">{email}</span>
            </div>
          </div>

          <div className="dropdown-divider" />

          {user ? (
            <>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => goTo('/profile')}
              >
                <UserRound size={18} />
                פרופיל משקיע
              </button>

              <div className="dropdown-divider" />

              <button
                type="button"
                className="dropdown-item dropdown-logout"
                onClick={handleLogout}
              >
                <LogOut size={18} />
                התנתקות
              </button>
            </>
          ) : (
            <button
              type="button"
              className="dropdown-item"
              onClick={() => goTo('/login')}
            >
              <UserRound size={18} />
              התחברות לחשבון
            </button>
          )}
        </div>
      )}
    </div>
  )
}
