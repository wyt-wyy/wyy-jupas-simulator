import { Link } from 'react-router-dom'
import { TierBadge } from '../components/TierBadge'
import { useApp } from '../context/AppContext'

export function Shortlist() {
  const { shortlist, reorderShortlist, clearShortlist, evaluationMap, toggleShortlist } = useApp()

  const items = shortlist
    .map((id) => evaluationMap.get(id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))

  function move(index: number, dir: -1 | 1) {
    const next = [...shortlist]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    reorderShortlist(next)
  }

  return (
    <section className="section">
      <p className="section__label">Shortlist / Banding Helper</p>
      <h2>Draft your JUPAS banding order</h2>
      <p className="section__lead">
        Bookmark programmes from detail pages, then arrange A–C style priority. Saved in
        localStorage on this device.
      </p>

      <div className="cta-row" style={{ marginBottom: '1.25rem' }}>
        <Link className="btn btn-solid" to="/explorer">
          Browse programmes
        </Link>
        {items.length ? (
          <button type="button" className="btn btn-danger" onClick={clearShortlist}>
            Clear shortlist
          </button>
        ) : null}
      </div>

      {!items.length ? (
        <div className="empty panel">
          No programmes shortlisted yet. Open a programme and tap “Add to shortlist”.
        </div>
      ) : (
        <div className="programme-list">
          {items.map((e, index) => {
            const band =
              index < 3 ? `A${index + 1}` : index < 6 ? `B${index - 2}` : `C${index - 5}`
            return (
              <div className="shortlist-item" key={e.programme.id}>
                <div className="band-slot" title="Suggested band slot">
                  {band}
                </div>
                <div>
                  <div className="programme-row__code">{e.programme.jupasCode}</div>
                  <div className="programme-row__name">
                    <Link to={`/programme/${e.programme.id}`}>{e.programme.name}</Link>
                  </div>
                  <p className="programme-row__meta">
                    {e.programme.universityShort} · Score{' '}
                    {e.weightedScore == null ? '—' : e.weightedScore}
                  </p>
                  <div style={{ marginTop: '0.35rem' }}>
                    <TierBadge tier={e.tier} />
                  </div>
                </div>
                <div className="cta-row">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => move(index, 1)}
                    disabled={index === items.length - 1}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => toggleShortlist(e.programme.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <p className="note" style={{ marginTop: '1.25rem' }}>
        Band labels (A1–C…) are a local planning aid only — confirm against the official JUPAS
        banding rules for the current cycle.
      </p>
    </section>
  )
}
