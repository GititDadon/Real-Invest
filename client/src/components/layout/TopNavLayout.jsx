import { Outlet } from 'react-router-dom'
import TopNav from './TopNav'
import '../../styles/topnav.css'

/**
 * The layout with the navigation on top instead of the sidebar. A page moves
 * to it by moving its route under this layout in App.jsx.
 *
 * The page keeps the same wrappers as in DashboardLayout (dashboard-main,
 * dashboard-content), so it looks the same apart from the navigation. The
 * bar sits inside dashboard-main, so a page's background shows through it.
 */
export default function TopNavLayout() {
  return (
    <div className="tn-layout">
      <div className="dashboard-main">
        <TopNav />

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
