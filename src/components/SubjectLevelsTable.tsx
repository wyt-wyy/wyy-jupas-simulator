import type { SubjectLevelStat, YearStats } from '../types'

function cell(v: string | null | undefined): string {
  return v == null || v === '' ? 'N/A' : v
}

export function SubjectLevelsPanel({ admissions }: { admissions: YearStats[] }) {
  const years = [...admissions].sort((a, b) => a.year - b.year)
  const anyDetail = years.some((y) => (y.subjectLevels?.length ?? 0) > 0)

  if (!anyDetail) {
    return (
      <p className="muted" style={{ marginTop: '1rem' }}>
        Per-subject AF grade levels are not published for this programme in the 2023–2025 PDFs (or
        could not be extracted). Overall Median / LQ / UQ above remain the reference.
      </p>
    )
  }

  return (
    <div className="subject-levels" style={{ marginTop: '1.25rem' }}>
      <h3>Per-subject DSE levels (AF reference)</h3>
      <p className="muted">
        Grades of applicants at the median / LQ / UQ position on the AF list — not a single
        student’s profile. Elective columns are generic slots as published. N/A = not published for
        that year or percentile.
      </p>
      {years.map((y) => (
        <YearSubjectTable key={y.year} year={y.year} levels={y.subjectLevels ?? []} />
      ))}
    </div>
  )
}

function YearSubjectTable({ year, levels }: { year: number; levels: SubjectLevelStat[] }) {
  if (!levels.length) {
    return (
      <div className="subject-year-block">
        <h4>{year}</h4>
        <p className="muted" style={{ margin: 0 }}>
          No per-subject grade table in the AF PDF for this year.
        </p>
      </div>
    )
  }

  const showUq = levels.some((l) => l.uq != null)

  return (
    <div className="subject-year-block">
      <h4>{year}</h4>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Median level</th>
              <th>LQ level</th>
              {showUq ? <th>UQ level</th> : null}
            </tr>
          </thead>
          <tbody>
            {levels.map((l) => (
              <tr key={`${year}-${l.subject}`}>
                <td>{l.subject}</td>
                <td>{cell(l.median)}</td>
                <td>{cell(l.lq)}</td>
                {showUq ? <td>{cell(l.uq)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
