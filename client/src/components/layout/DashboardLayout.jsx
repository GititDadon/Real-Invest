import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Navbar from './Navbar'

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(
    () => window.innerWidth <= 768
  )

  const toggleSidebar = () => {
    setCollapsed(prev => !prev)
  }

  return (
    <div
      className={`dashboard-layout ${
        collapsed ? 'sidebar-collapsed' : ''
      }`}
    >
      <Sidebar />

      <div className="dashboard-main">
        <Navbar
          collapsed={collapsed}
          onToggleSidebar={toggleSidebar}
        />

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}