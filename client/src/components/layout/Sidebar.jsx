import {
  LayoutDashboard,
  Building2,
  Calculator,
  ArrowLeftRight,
  Bookmark,
  UserRound,
} from 'lucide-react'

import { NavLink } from 'react-router-dom'
import Logo from '../common/Logo'

const navigation = [
  { label: 'דשבורד', path: '/dashboard', icon: LayoutDashboard },
  { label: 'מאגר נכסים', path: '/properties', icon: Building2 },
  { label: 'ניתוח השקעה', path: '/analysis', icon: Calculator },
  { label: 'השוואת נכסים', path: '/compare', icon: ArrowLeftRight },
  { label:' היסטוריית ניתוחים', path: '/saved', icon: Bookmark },
  { label: 'פרופיל משקיע', path: '/profile', icon: UserRound },
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <Logo />

      <span className="sidebar-caption">
        סביבת השקעות
      </span>

      <nav className="sidebar-nav" aria-label="ניווט ראשי">
        {navigation.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            aria-label={label}
            title={label}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        RealVest © 2026
      </div>
    </aside>
  )
}