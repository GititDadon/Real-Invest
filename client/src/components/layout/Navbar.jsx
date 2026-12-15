import {
  UserRound,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'

export default function Navbar({
  collapsed,
  onToggleSidebar,
}) {
  return (
    <header className="navbar">

      <div className="navbar-start">

        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggleSidebar}
          aria-label={collapsed ? 'פתיחת תפריט' : 'צמצום תפריט'}
          aria-expanded={!collapsed}
          title={collapsed ? 'פתיחת תפריט' : 'צמצום תפריט'}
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
        <div className="navbar-user">

          <div className="user-avatar">
            <UserRound size={20} />
          </div>

          <div className="user-details">
            <strong>משקיע</strong>
            <span>החשבון שלי</span>
          </div>

        </div>
      </div>

    </header>
  )
}