import { Link } from 'react-router-dom'
import { TierBadge } from '../components/TierBadge'
import { TIER_HINTS, TIER_LABELS, type ChanceTier } from '../types'

const order: ChanceTier[] = ['higher', 'moderate', 'less', 'cannot']

export function Guide() {
  return (
    <section className="section">
      <p className="section__label">Guidance</p>
      <h2>How chance tiers work</h2>
      <p className="section__lead">
        Tiers compare your programme-weighted score only with the most recent AF year that has a
        median or LQ (prefer 2025; otherwise the latest earlier year). Multi-year charts are for
        reference only — never averaged into the tier. Counselling signals, not offers.
      </p>

      <div className="panel">
        <h3>The four tiers</h3>
        <ul className="check-list">
          {order.map((t) => (
            <li key={t}>
              <TierBadge tier={t} />
              <span>
                <strong>{TIER_LABELS[t]}</strong>
                <br />
                <span className="muted">{TIER_HINTS[t]}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel" style={{ marginTop: '1rem' }}>
        <h3>How we assign a tier</h3>
        <ol>
          <li>Check general / core / specific / elective requirements (including CSD Attained where required).</li>
          <li>If any requirement fails → <strong>Cannot Enter</strong>.</li>
          <li>Otherwise compute the programme-weighted score (Best 5/6 + multipliers + scale).</li>
          <li>
            Compare to AF <strong>2025</strong> median/LQ only. If 2025 is missing for that
            programme, fall back to the latest year with stats and say so in the explanation:
            <ul>
              <li>score ≥ median → Higher Chances</li>
              <li>LQ ≤ score &lt; median → Moderate Chances</li>
              <li>score &lt; LQ → Less Chances</li>
            </ul>
          </li>
        </ol>
        <p className="note">
          AF score scales differ by university and year (e.g. 5**=7 vs 5**=8.5; PolyU uses its own
          weighted scale). Do not compare raw medians across institutions or average older years into
          the chance tier.
        </p>
      </div>

      <div className="panel" style={{ marginTop: '1rem' }}>
        <h3>Data years in this build</h3>
        <p>
          Integrated from JUPAS Admissions Scores PDFs for <strong>2016–2025</strong>, including
          per-subject DSE levels where the PDFs publish them (e.g. HKBU, CityU, CUHK, Lingnan).
          Charts and tables always list every year from 2016 through 2025; missing metrics show as{' '}
          <strong>N/A</strong>. Dataset updates stay in the repo JSON/CSV and teacher guide — not in
          the student UI.
        </p>
        <div className="cta-row">
          <Link className="btn btn-solid" to="/marks">
            Enter predicted marks
          </Link>
          <Link className="btn btn-ghost" to="/explorer">
            Open explorer
          </Link>
        </div>
      </div>
    </section>
  )
}
