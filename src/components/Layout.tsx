import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { StepTracker } from './StepTracker'

const links = [
  { to: '/explorer', label: 'Explorer' },
  { to: '/marks', label: 'Predicted Marks' },
  { to: '/shortlist', label: 'Shortlist' },
  { to: '/guide', label: 'How tiers work' },
  { to: '/teacher', label: 'Teacher Data' },
]

export function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const showSteps = pathname !== '/'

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
        {showSteps ? (
          <div className="site-header__steps">
            <StepTracker />
          </div>
        ) : null}
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer__inner">
          <strong>TWGHs Mrs. Wu York Yu Memorial College</strong>
          <p style={{ margin: '0.35rem 0 0' }}>
            Admissions Median / LQ / UQ (and per-subject levels where published) come from JUPAS AF
            PDFs 2016–2025. Interviews, banding, and yearly competition still affect offers. Confirm
            weightings on official programme pages before counselling.
          </p>
        </div>
      </footer>
    </div>
  )
}
