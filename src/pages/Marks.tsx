import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { ALL_ELECTIVE_OPTIONS, GRADE_OPTIONS } from '../lib/grades'
import type { CsdStatus, GradeLabel, SubjectGrade } from '../types'

export function Marks() {
  const { profile, setProfile, resetProfile, loadSampleProfile, evaluations } = useApp()
  const [addSubject, setAddSubject] = useState('')

  const tierCounts = useMemo(() => {
    const counts = { higher: 0, moderate: 0, less: 0, cannot: 0 }
    for (const e of evaluations) counts[e.tier]++
    return counts
  }, [evaluations])

  const usedElectives = new Set(
    profile.subjects.filter((s) => !s.isCore && !s.isCsd).map((s) => s.subject),
  )
  const addable = ALL_ELECTIVE_OPTIONS.filter((s) => !usedElectives.has(s))

  function updateGrade(index: number, grade: string) {
    const subjects = profile.subjects.map((s, i) => (i === index ? { ...s, grade: grade as SubjectGrade['grade'] } : s))
    setProfile({ subjects })
  }

  function removeElective(index: number) {
    const target = profile.subjects[index]
    if (target.isCore || target.isCsd) return
    setProfile({ subjects: profile.subjects.filter((_, i) => i !== index) })
  }

  function addElective() {
    if (!addSubject) return
    setProfile({
      subjects: [...profile.subjects, { subject: addSubject, grade: '' }],
    })
    setAddSubject('')
  }

  return (
    <section className="section">
      <p className="section__label">Predicted Marks</p>
      <h2>Your HKDSE profile</h2>
      <p className="section__lead">
        Grades recalculate every programme instantly and save to this browser via localStorage.
      </p>

      <div className="cta-row" style={{ marginBottom: '1.25rem' }}>
        <button type="button" className="btn btn-solid" onClick={loadSampleProfile}>
          Load sample student profile
        </button>
        <button type="button" className="btn btn-ghost" onClick={resetProfile}>
          Reset
        </button>
        <Link className="btn btn-ghost" to="/explorer">
          View explorer results
        </Link>
      </div>

      <div className="panel" style={{ marginBottom: '1rem' }}>
        <p style={{ margin: 0 }}>
          Live tiers across {evaluations.length} programmes:{' '}
          <strong>{tierCounts.higher}</strong> higher · <strong>{tierCounts.moderate}</strong>{' '}
          moderate · <strong>{tierCounts.less}</strong> less · <strong>{tierCounts.cannot}</strong>{' '}
          cannot enter
        </p>
      </div>

      <div className="marks-grid">
        {profile.subjects.map((s, index) => (
          <div className="mark-row" key={`${s.subject}-${index}`}>
            <div>
              <strong>{s.subject}</strong>
              {s.isCore ? <span className="muted"> · core</span> : null}
            </div>
            {s.isCsd ? (
              <select
                value={s.grade}
                onChange={(e) => updateGrade(index, e.target.value)}
                aria-label={`${s.subject} grade`}
              >
                <option value="">Select…</option>
                <option value="Attained">Attained</option>
                <option value="Not Attained">Not Attained</option>
              </select>
            ) : (
              <select
                value={s.grade}
                onChange={(e) => updateGrade(index, e.target.value as GradeLabel | CsdStatus | '')}
                aria-label={`${s.subject} grade`}
              >
                <option value="">Select…</option>
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g === 'U' ? 'Unclassified (U)' : g}
                  </option>
                ))}
              </select>
            )}
            {!s.isCore && !s.isCsd ? (
              <button
                type="button"
                className="icon-btn"
                onClick={() => removeElective(index)}
                aria-label={`Remove ${s.subject}`}
              >
                Remove
              </button>
            ) : (
              <span />
            )}
          </div>
        ))}
      </div>

      <div className="panel" style={{ marginTop: '1.25rem' }}>
        <h3>Add elective</h3>
        <div className="toolbar__row">
          <div className="field search-grow">
            <label htmlFor="add-elective">Subject</label>
            <select
              id="add-elective"
              value={addSubject}
              onChange={(e) => setAddSubject(e.target.value)}
            >
              <option value="">Choose elective…</option>
              {addable.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label>&nbsp;</label>
            <button type="button" className="btn btn-solid" onClick={addElective} disabled={!addSubject}>
              Add
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
