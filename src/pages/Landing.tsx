import { Link } from 'react-router-dom'

export function Landing() {
  return (
    <>
      <section className="hero" aria-label="Welcome">
        <div className="hero__visual" aria-hidden="true" />
        <div className="hero__content">
          <p className="hero__brand">WYY School</p>
          <h1 className="hero__headline">JUPAS Programme Selection & Admissions Simulator</h1>
          <p className="hero__support">
            Match predicted HKDSE grades to programme requirements and 2016–2025 JUPAS AF admissions
            bands — then draft a smarter shortlist.
          </p>
          <div className="cta-row">
            <Link className="btn btn-primary" to="/marks">
              Enter predicted marks
            </Link>
            <Link className="btn btn-secondary" to="/explorer">
              Explore programmes
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <p className="section__label">How it works</p>
        <h2>One clear path from grades to banding</h2>
        <p className="section__lead">
          Built for TWGHs Mrs. Wu York Yu Memorial College students and teachers. Scores are
          guidance — not guarantees.
        </p>
        <div className="howto-steps">
          <div className="howto-step">
            <strong>1. Set predicted marks</strong>
            <p className="muted" style={{ margin: 0 }}>
              Core subjects, CSD, and electives save automatically in this browser.
            </p>
          </div>
          <div className="howto-step">
            <strong>2. Explore & compare</strong>
            <p className="muted" style={{ margin: 0 }}>
              Search by JS-code or university, then see a transparent chance tier for each programme.
            </p>
          </div>
          <div className="howto-step">
            <strong>3. Draft your shortlist</strong>
            <p className="muted" style={{ margin: 0 }}>
              Bookmark programmes and organise a banding strategy before JUPAS submission.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
