import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/explorer', label: 'Explorer' },
  { to: '/marks', label: 'Predicted Marks' },
  { to: '/shortlist', label: 'Shortlist' },
  { to: '/teacher', label: 'Teacher Data' },
]

export function Layout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header__inner">
          <NavLink to="/" className="brand-mark" onClick={() => setOpen(false)}>
            <span className="brand-mark__school">WYY School</span>
            <span className="brand-mark__product">JUPAS Admissions Simulator</span>
          </NavLink>
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-label="Toggle navigation"
            onClick={() => setOpen((v) => !v)}
          >
            Menu
          </button>
          <nav className={`nav-links ${open ? 'open' : ''}`}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} onClick={() => setOpen(false)}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer__inner">
          <strong>TWGHs Mrs. Wu York Yu Memorial College</strong>
          <p style={{ margin: '0.35rem 0 0' }}>
            Historical admissions scores are reference only. Interviews, banding, and yearly
            competition affect actual offers. Sample starter data — replace with official figures
            before counselling.
          </p>
        </div>
      </footer>
    </div>
  )
}
