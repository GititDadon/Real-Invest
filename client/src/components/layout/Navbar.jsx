import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  UserRound,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  LogOut,
} from 'lucide-react'

import useAuth from '../../hooks/useAuth'

export default function Navbar({
  collapsed,
  onToggleSidebar,
}) {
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
    .map(word => word.charAt(0))
    .join('')
    .toUpperCase()

  // Close menu when clicking outside
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener(
      'pointerdown',
      handleClickOutside
    )

    document.addEventListener(
      'keydown',
      handleEscape
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleClickOutside
      )

      document.removeEventListener(
        'keydown',
        handleEscape
      )
    }
  }, [isOpen])

  const handleProfile = () => {
    setIsOpen(false)
    navigate('/profile')
  }

  const handleLogout = () => {
    setIsOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="navbar">

      <div className="navbar-start">

        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggleSidebar}
          aria-label={
            collapsed
              ? 'פתיחת תפריט'
              : 'צמצום תפריט'
          }
          aria-expanded={!collapsed}
          title={
            collapsed
              ? 'פתיחת תפריט'
              : 'צמצום תפריט'
          }
        >
          {collapsed ? (
            <PanelRightOpen size={22} />
          ) : (
            <PanelRightClose size={22} />
          )}
        </button>

        <span className="navbar-title">
          סביבת המשקיע
        </span>

      </div>

      <div className="navbar-actions">

        <div className="user-menu-wrapper" ref={menuRef}>

          <button
            type="button"
            ref={triggerRef}
            className={`navbar-user user-menu-trigger ${
              isOpen ? 'is-open' : ''
            }`}
            onClick={() => setIsOpen(prev => !prev)}
            aria-expanded={isOpen}
            aria-controls={isOpen ? 'user-dropdown' : undefined}
            aria-label="תפריט החשבון שלי"
          >

            <div className="user-avatar">
              {user ? initials : <UserRound size={20} />}
            </div>

            <div className="user-details">
              <strong>{fullName}</strong>
              <span>החשבון שלי</span>
            </div>

            <ChevronDown
              size={16}
              className="user-chevron"
            />

          </button>

          {isOpen && (
            <div
              className="user-dropdown"
              id="user-dropdown"
            >

              <div className="dropdown-header">

                <div className="dropdown-avatar">
                  {user
                    ? initials
                    : <UserRound size={22} />
                  }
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
                    onClick={handleProfile}
                  >
                    <UserRound size={18} />
                    הפרופיל שלי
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
                  onClick={() => {
                    setIsOpen(false)
                    navigate('/login')
                  }}
                >
                  <UserRound size={18} />
                  התחברות לחשבון
                </button>
              )}

            </div>
          )}

        </div>

      </div>

    </header>
  )
}