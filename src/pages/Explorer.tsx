import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { TierBadge } from '../components/TierBadge'
import { useApp } from '../context/AppContext'
import { TIER_LABELS, type ChanceTier } from '../types'

export function Explorer() {
  const { evaluations } = useApp()
  const [q, setQ] = useState('')
  const [uni, setUni] = useState('all')
  const [discipline, setDiscipline] = useState('all')
  const [tier, setTier] = useState<'all' | ChanceTier>('all')

  const universities = useMemo(
    () =>
      Array.from(new Set(evaluations.map((e) => e.programme.universityShort))).sort(),
    [evaluations],
  )
  const disciplines = useMemo(
    () => Array.from(new Set(evaluations.map((e) => e.programme.discipline))).sort(),
    [evaluations],
  )

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    return evaluations.filter((e) => {
      const p = e.programme
      if (uni !== 'all' && p.universityShort !== uni) return false
      if (discipline !== 'all' && p.discipline !== discipline) return false
      if (tier !== 'all' && e.tier !== tier) return false
      if (!query) return true
      const hay = [
        p.jupasCode,
        p.name,
        p.nameZh ?? '',
        p.university,
        p.universityShort,
        p.faculty,
        p.discipline,
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(query)
    })
  }, [evaluations, q, uni, discipline, tier])

  return (
    <section className="section">
      <p className="section__label">Programme Explorer</p>
      <h2>Find programmes that fit your profile</h2>
      <p className="section__lead">
        Search by JS-code, name, university, or faculty. Filter by chance tier after entering
        predicted marks.
      </p>

      <div className="toolbar panel">
        <div className="toolbar__row">
          <div className="field search-grow">
            <label htmlFor="search">Search</label>
            <input
              id="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. JS4001, Engineering, HKUST…"
            />
          </div>
          <div className="field">
            <label htmlFor="uni">University</label>
            <select id="uni" value={uni} onChange={(e) => setUni(e.target.value)}>
              <option value="all">All</option>
              {universities.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="disc">Discipline</label>
            <select
              id="disc"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
            >
              <option value="all">All</option>
              {disciplines.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tier">Chance tier</label>
            <select
              id="tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as 'all' | ChanceTier)}
            >
              <option value="all">All</option>
              {(Object.keys(TIER_LABELS) as ChanceTier[]).map((t) => (
                <option key={t} value={t}>
                  {TIER_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Showing {filtered.length} of {evaluations.length} programmes
        </p>
      </div>

      <div className="programme-list">
        {filtered.map((e, i) => (
          <Link
            key={e.programme.id}
            to={`/programme/${e.programme.id}`}
            className="programme-row"
            style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
          >
            <div>
              <div className="programme-row__code">{e.programme.jupasCode}</div>
              <div className="programme-row__name">{e.programme.name}</div>
              <p className="programme-row__meta">
                {e.programme.universityShort} · {e.programme.faculty} · {e.programme.discipline}
              </p>
            </div>
            <div className="programme-row__side">
              <TierBadge tier={e.tier} />
              <span className="score-chip">
                Score {e.weightedScore == null ? '—' : e.weightedScore}
              </span>
            </div>
          </Link>
        ))}
        {!filtered.length && (
          <div className="empty panel">No programmes match these filters.</div>
        )}
      </div>
    </section>
  )
}
