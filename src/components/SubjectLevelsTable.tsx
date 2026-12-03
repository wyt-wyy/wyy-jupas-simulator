import { AF_YEARS, AF_YEAR_LABEL } from '../lib/afYears'
import type { SubjectLevelStat, YearStats } from '../types'

function cell(v: string | null | undefined): string {
  return v == null || v === '' ? 'N/A' : v
}

export function SubjectLevelsPanel({ admissions }: { admissions: YearStats[] }) {
  const byYear = new Map(admissions.map((a) => [a.year, a]))
  const years = AF_YEARS.map(
    (year) => byYear.get(year) ?? { year, median: null, lq: null, uq: null, intake: null, offers: null, subjectLevels: [] },
  )
  const withDetail = years.filter((y) => (y.subjectLevels?.length ?? 0) > 0)
  const without = years.filter((y) => !(y.subjectLevels?.length ?? 0))

  if (!withDetail.length) {
    return (
      <p className="muted" style={{ marginTop: '1rem' }}>
        Per-subject AF grade levels are not published for this programme in the {AF_YEAR_LABEL} PDFs
        (or could not be extracted). Overall Median / LQ / UQ above remain the reference.
      </p>
    )
  }

  return (
    <div className="subject-levels" style={{ marginTop: '1.25rem' }}>
      <h3>Per-subject DSE levels (AF reference)</h3>
      <p className="muted">
        Grades of applicants at the median / LQ / UQ position on the AF list — not a single
        student’s profile. Each subject percentile is calculated separately in AF tables, so an LQ
        level can be higher than the median for that subject. Elective columns are generic slots as
        published. Coverage varies by university and year ({AF_YEAR_LABEL}).
      </p>
      {withDetail.map((y) => (
        <YearSubjectTable key={y.year} year={y.year} levels={y.subjectLevels ?? []} />
      ))}
      {without.length ? (
        <p className="muted" style={{ marginTop: '0.85rem' }}>
          No per-subject table in AF PDF for: {without.map((y) => y.year).join(', ')} (N/A).
        </p>
      ) : null}
    </div>
  )
}

function YearSubjectTable({ year, levels }: { year: number; levels: SubjectLevelStat[] }) {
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
