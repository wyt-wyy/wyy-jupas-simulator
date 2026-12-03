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
import type { YearStats } from '../types'

export function AdmissionsChart({ admissions }: { admissions: YearStats[] }) {
  const data = [...admissions]
    .sort((a, b) => a.year - b.year)
    .map((y) => ({
      year: String(y.year),
      Median: y.median,
      LQ: y.lq,
      UQ: y.uq,
    }))

  const hasAny = data.some((d) => d.Median != null || d.LQ != null || d.UQ != null)
  if (!hasAny) {
    return <p className="muted">No admissions chart data available for the AF years in this dataset.</p>
  }

  return (
    <div className="stat-chart stat-chart--wide">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(20,36,31,0.08)" strokeDasharray="3 3" />
          <XAxis dataKey="year" tick={{ fill: '#3a524a', fontSize: 12 }} />
          <YAxis tick={{ fill: '#3a524a', fontSize: 12 }} width={36} />
          <Tooltip
            contentStyle={{
              borderRadius: 8,
              border: '1px solid rgba(20,36,31,0.12)',
              fontSize: 13,
            }}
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
