import { Link, useParams } from 'react-router-dom'
import { AdmissionsChart } from '../components/AdmissionsChart'
import { SubjectLevelsPanel } from '../components/SubjectLevelsTable'
import { TierBadge } from '../components/TierBadge'
import { useApp } from '../context/AppContext'
import { AF_YEARS, AF_YEAR_LABEL } from '../lib/afYears'

function na(v: number | null | undefined): string {
  return v == null ? 'N/A' : String(v)
}

export function ProgrammeDetail() {
  const { id } = useParams()
  const { evaluationMap, shortlist, toggleShortlist } = useApp()
  const evaluation = id ? evaluationMap.get(id) : undefined

  if (!evaluation) {
    return (
      <section className="section">
        <h2>Programme not found</h2>
        <p>
          <Link to="/explorer">Back to explorer</Link>
        </p>
      </section>
    )
  }

  const { programme: p, requirementChecks, weightedScore, tier, explanation } = evaluation
  const bookmarked = shortlist.includes(p.id)

  return (
    <>
      <div className="detail-hero">
        <p className="section__label">
          <Link to="/explorer">Explorer</Link> / {p.jupasCode}
        </p>
        <h1 style={{ fontSize: 'clamp(1.7rem, 3.5vw, 2.5rem)', marginBottom: '0.35rem' }}>
          {p.name}
        </h1>
        {p.nameZh ? <p className="muted">{p.nameZh}</p> : null}
        <p style={{ marginBottom: '1rem' }}>
          {p.university} · {p.faculty} · JUPAS {p.jupasCode}
        </p>
        <div className="cta-row" style={{ marginBottom: '1rem' }}>
          <TierBadge tier={tier} showHint />
          <button
            type="button"
            className={`btn ${bookmarked ? 'btn-ghost' : 'btn-solid'}`}
            onClick={() => toggleShortlist(p.id)}
          >
            {bookmarked ? 'Remove from shortlist' : 'Add to shortlist'}
          </button>
        </div>
        <p className="note" style={{ marginBottom: 0 }}>
          {explanation}
        </p>
      </div>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="detail-grid">
          <div className="panel">
            <h2>Overview</h2>
            <p>{p.intro}</p>
            {p.highlights?.length ? (
              <ul>
                {p.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            ) : null}
            {p.dataNote ? <p className="muted">{p.dataNote}</p> : null}
          </div>

          <div className="panel">
            <h2>Your weighted score</h2>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', color: 'var(--teal-deep)', margin: '0.25rem 0 0.75rem' }}>
              {weightedScore == null ? '—' : weightedScore}
            </p>
            <p className="muted">
              Mode: {p.weighting.mode.replace(/_/g, ' ').toUpperCase()} · scale{' '}
              {p.weighting.scoreScale ?? 'standard7'} · {p.weighting.scaleNote}
            </p>
            {p.weighting.formulaNote ? <p>{p.weighting.formulaNote}</p> : null}
            {p.weighting.mode === 'best5_max_heavier' && p.weighting.maxHeavierSubjects != null ? (
              <p className="note" style={{ marginTop: '0.5rem' }}>
                At most {p.weighting.maxHeavierSubjects} subjects in the Best 5 may use a heavier
                multiplier — the app picks the combination that maximises your score.
              </p>
            ) : null}
            {Object.keys(p.weighting.multipliers).length || p.weighting.categoryRules?.length ? (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Subject / category</th>
                      <th>Heavier weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...Object.entries(p.weighting.multipliers)]
                      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                      .map(([subject, mult]) => (
                        <tr key={subject}>
                          <td>{subject}</td>
                          <td>×{mult}</td>
                        </tr>
                      ))}
                    {(p.weighting.categoryRules ?? []).map((rule) => (
                      <tr key={rule.id}>
                        <td>
                          Best {rule.pick} of {rule.subjects.slice(0, 4).join(', ')}
                          {rule.subjects.length > 4 ? '…' : ''}
                        </td>
                        <td>×{rule.multiplier}</td>
                      </tr>
                    ))}
                    {p.weighting.mode === 'best5_plus_6th' ? (
                      <tr>
                        <td>6th subject bonus</td>
                        <td>×{p.weighting.sixthBonusWeight ?? 0.5}</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">Equal weight across selected Best subjects.</p>
            )}
            {p.weighting.bonusNote && p.weighting.bonusNote !== p.weighting.formulaNote ? (
              <p className="muted">{p.weighting.bonusNote}</p>
            ) : null}
            {p.weighting.source ? <p className="muted">Source: {p.weighting.source}</p> : null}
          </div>
        </div>

        <div className="panel" style={{ marginTop: '1rem' }}>
          <h2>Entry requirements</h2>
          {p.requirements.notes ? <p className="muted">{p.requirements.notes}</p> : null}
          <ul className="check-list">
            {requirementChecks.map((c) => (
              <li key={c.label} className={c.ok ? undefined : 'fail'}>
                <span className={`flag ${c.ok ? 'ok' : 'bad'}`}>{c.ok ? 'Pass' : 'Fail'}</span>
                <span>
                  <strong>{c.label}</strong>
                  <br />
                  <span className="muted">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel" style={{ marginTop: '1rem' }}>
          <h2>Admissions {AF_YEAR_LABEL} (JUPAS AF)</h2>
          <p className="note">
            Figures extracted from JUPAS Admissions Scores PDFs ({AF_YEAR_LABEL}) for local Main
            Round offers. Interviews, banding, and competition still affect offers. Missing year
            metrics show as N/A. Do not compare raw scores across universities — scales differ.
          </p>
          <AdmissionsChart admissions={p.admissions} />
          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Median</th>
                  <th>LQ</th>
                  <th>UQ</th>
                  <th>Intake</th>
                  <th>Offers</th>
                </tr>
              </thead>
              <tbody>
                {AF_YEARS.map((year) => {
                  const y = p.admissions.find((a) => a.year === year)
                  return (
                    <tr key={year}>
                      <td>{year}</td>
                      <td>{na(y?.median)}</td>
                      <td>{na(y?.lq)}</td>
                      <td>{na(y?.uq)}</td>
                      <td>{na(y?.intake)}</td>
                      <td>{na(y?.offers)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <SubjectLevelsPanel admissions={p.admissions} />
        </div>

        <div className="panel" style={{ marginTop: '1rem' }}>
          <h2>Official links</h2>
          <div className="links-row">
            {p.links.programme ? (
              <a className="btn btn-ghost" href={p.links.programme} target="_blank" rel="noreferrer">
                Programme page
              </a>
            ) : null}
            {p.links.universityAdmissions ? (
              <a
                className="btn btn-ghost"
                href={p.links.universityAdmissions}
                target="_blank"
                rel="noreferrer"
              >
                University admissions
              </a>
            ) : null}
            {p.links.jupas ? (
              <a className="btn btn-ghost" href={p.links.jupas} target="_blank" rel="noreferrer">
                JUPAS
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </>
  )
}
