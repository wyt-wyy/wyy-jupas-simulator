import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AF_YEARS, AF_YEAR_LABEL } from '../lib/afYears'
import type { YearStats } from '../types'

/** Always plot the full AF year axis (2016–2025), even when a year has N/A. */
export function AdmissionsChart({ admissions }: { admissions: YearStats[] }) {
  const byYear = new Map(admissions.map((a) => [a.year, a]))
  const data = AF_YEARS.map((year) => {
    const y = byYear.get(year)
    return {
      year: String(year),
      Median: y?.median ?? null,
      LQ: y?.lq ?? null,
      UQ: y?.uq ?? null,
    }
  })

  const hasAny = data.some((d) => d.Median != null || d.LQ != null || d.UQ != null)
  if (!hasAny) {
    return (
      <p className="muted">
        No admissions chart data available for AF years {AF_YEAR_LABEL} in this dataset.
      </p>
    )
  }

  return (
    <div className="stat-chart stat-chart--wide">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(20,36,31,0.08)" strokeDasharray="3 3" />
          <XAxis
            dataKey="year"
            tick={{ fill: '#3a524a', fontSize: 11 }}
            interval={0}
            angle={-35}
            textAnchor="end"
            height={48}
          />
          <YAxis tick={{ fill: '#3a524a', fontSize: 12 }} width={40} />
          <Tooltip
            contentStyle={{
              borderRadius: 8,
              border: '1px solid rgba(20,36,31,0.12)',
              fontSize: 13,
            }}
            formatter={(value) => (value == null ? 'N/A' : value)}
          />
          <Legend />
          <Line type="monotone" dataKey="UQ" stroke="#1a9a8f" strokeWidth={2} connectNulls={false} />
          <Line type="monotone" dataKey="Median" stroke="#0d6e66" strokeWidth={2.5} connectNulls={false} />
          <Line type="monotone" dataKey="LQ" stroke="#b86a1c" strokeWidth={2} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
