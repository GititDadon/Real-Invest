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