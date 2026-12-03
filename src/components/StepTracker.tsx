import { NavLink } from 'react-router-dom'

const steps = [
  { to: '/marks', label: '1 · Marks' },
  { to: '/explorer', label: '2 · Explorer' },
  { to: '/shortlist', label: '3 · Shortlist' },
  { to: '/guide', label: '4 · How tiers work' },
]

export function StepTracker() {
  return (
    <nav className="step-tracker" aria-label="Study path">
      {steps.map((s) => (
        <NavLink key={s.to} to={s.to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
          {s.label}
        </NavLink>
      ))}
    </nav>
  )
}
