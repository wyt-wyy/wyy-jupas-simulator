import type { Programme, ProgrammeDataset, YearStats } from '../types'

function isProgramme(p: unknown): p is Programme {
  if (!p || typeof p !== 'object') return false
  const o = p as Record<string, unknown>
  return typeof o.jupasCode === 'string' && typeof o.name === 'string' && typeof o.university === 'string'
}

export function parseProgrammeDataset(raw: unknown): ProgrammeDataset {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid JSON: expected an object')
  const o = raw as Record<string, unknown>

  if (Array.isArray(o.programmes)) {
    const programmes = o.programmes.filter(isProgramme)
    if (!programmes.length) throw new Error('No valid programmes found in JSON')
    return {
      meta: {
        title: (o.meta as ProgrammeDataset['meta'])?.title ?? 'Imported dataset',
        version: (o.meta as ProgrammeDataset['meta'])?.version ?? 'imported',
        updated: (o.meta as ProgrammeDataset['meta'])?.updated ?? new Date().toISOString().slice(0, 10),
        disclaimer:
          (o.meta as ProgrammeDataset['meta'])?.disclaimer ??
          'Imported data — verify against official sources.',
      },
      programmes,
    }
  }

  if (Array.isArray(raw)) {
    const programmes = (raw as unknown[]).filter(isProgramme)
    if (!programmes.length) throw new Error('No valid programmes in array')
    return {
      meta: {
        title: 'Imported array',
        version: 'imported',
        updated: new Date().toISOString().slice(0, 10),
        disclaimer: 'Imported data — verify against official sources.',
      },
      programmes,
    }
  }

  throw new Error('JSON must contain a programmes array')
}

function yearField(p: Programme, year: number, field: keyof YearStats): string {
  const y = p.admissions?.find((a) => a.year === year)
  if (!y) return ''
  const v = y[field]
  return v == null ? '' : String(v)
}

export function programmesToCsv(programmes: Programme[]): string {
  const headers = [
    'jupasCode',
    'name',
    'university',
    'universityShort',
    'faculty',
    'discipline',
    'intro',
    'weightingMode',
    'scaleNote',
    'csdRequired',
    'electivesMin',
    'median_2023',
    'lq_2023',
    'uq_2023',
    'median_2024',
    'lq_2024',
    'uq_2024',
    'median_2025',
    'lq_2025',
    'uq_2025',
    'programmeUrl',
    'admissionsUrl',
    'jupasUrl',
    'dataNote',
  ]
  const rows = programmes.map((p) =>
    [
      p.jupasCode,
      p.name,
      p.university,
      p.universityShort,
      p.faculty,
      p.discipline,
      p.intro,
      p.weighting.mode,
      p.weighting.scaleNote,
      String(p.requirements.csdRequired),
      String(p.requirements.electivesMin),
      yearField(p, 2024, 'median'),
      yearField(p, 2024, 'lq'),
      yearField(p, 2024, 'uq'),
      yearField(p, 2025, 'median'),
      yearField(p, 2025, 'lq'),
      yearField(p, 2025, 'uq'),
      yearField(p, 2026, 'median'),
      yearField(p, 2026, 'lq'),
      yearField(p, 2026, 'uq'),
      p.links.programme ?? '',
      p.links.universityAdmissions ?? '',
      p.links.jupas ?? '',
      p.dataNote ?? '',
    ]
      .map(csvEscape)
      .join(','),
  )
  return [headers.join(','), ...rows].join('\n')
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      result.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  result.push(cur)
  return result
}

function numOrNull(v: string): number | null {
  if (!v.trim()) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** CSV import updates stats / basic fields on matching jupasCode; creates stubs for new codes. */
export function mergeCsvIntoProgrammes(csv: string, existing: Programme[]): Programme[] {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) throw new Error('CSV needs a header row and at least one data row')
  const headers = parseCsvLine(lines[0]).map((h) => h.trim())
  const idx = (name: string) => headers.indexOf(name)

  const byCode = new Map(existing.map((p) => [p.jupasCode, structuredClone(p)]))

  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line)
    const code = cols[idx('jupasCode')]?.trim()
    if (!code) continue

    const current = byCode.get(code)
    const admissions = (years: number[]): YearStats[] =>
      years.map((year) => ({
        year,
        median: numOrNull(cols[idx(`median_${year}`)] ?? ''),
        lq: numOrNull(cols[idx(`lq_${year}`)] ?? ''),
        uq: numOrNull(cols[idx(`uq_${year}`)] ?? ''),
        intake: current?.admissions.find((a) => a.year === year)?.intake ?? null,
        offers: current?.admissions.find((a) => a.year === year)?.offers ?? null,
      }))

    if (current) {
      if (idx('name') >= 0 && cols[idx('name')]) current.name = cols[idx('name')]
      if (idx('university') >= 0 && cols[idx('university')]) current.university = cols[idx('university')]
      if (idx('universityShort') >= 0 && cols[idx('universityShort')])
        current.universityShort = cols[idx('universityShort')]
      if (idx('faculty') >= 0 && cols[idx('faculty')]) current.faculty = cols[idx('faculty')]
      if (idx('discipline') >= 0 && cols[idx('discipline')]) current.discipline = cols[idx('discipline')]
      if (idx('intro') >= 0 && cols[idx('intro')]) current.intro = cols[idx('intro')]
      if (idx('dataNote') >= 0) current.dataNote = cols[idx('dataNote')] || current.dataNote
      if (idx('programmeUrl') >= 0 && cols[idx('programmeUrl')])
        current.links.programme = cols[idx('programmeUrl')]
      if (idx('admissionsUrl') >= 0 && cols[idx('admissionsUrl')])
        current.links.universityAdmissions = cols[idx('admissionsUrl')]
      if (idx('jupasUrl') >= 0 && cols[idx('jupasUrl')]) current.links.jupas = cols[idx('jupasUrl')]
      current.admissions = admissions([2023, 2024, 2025])
      byCode.set(code, current)
    } else {
      const stub: Programme = {
        id: code.toLowerCase(),
        jupasCode: code,
        name: cols[idx('name')] || code,
        university: cols[idx('university')] || 'Unknown',
        universityShort: cols[idx('universityShort')] || '—',
        faculty: cols[idx('faculty')] || '—',
        discipline: cols[idx('discipline')] || '—',
        intro: cols[idx('intro')] || 'Imported via CSV — complete requirements & weighting in JSON.',
        highlights: [],
        requirements: {
          csdRequired: (cols[idx('csdRequired')] ?? 'true').toLowerCase() !== 'false',
          core: [
            { subject: 'Chinese Language', minGrade: '3' },
            { subject: 'English Language', minGrade: '3' },
            { subject: 'Mathematics', minGrade: '2' },
          ],
          specific: [],
          electivesMin: numOrNull(cols[idx('electivesMin')] ?? '') ?? 2,
          notes: 'Stub from CSV import — fill full requirements in JSON.',
        },
        weighting: {
          mode: (cols[idx('weightingMode')] as Programme['weighting']['mode']) || 'best5',
          scaleNote: cols[idx('scaleNote')] || 'Standard DSE: 5**=7 … 1=1',
          multipliers: {},
        },
        admissions: admissions([2023, 2024, 2025]),
        links: {
          programme: cols[idx('programmeUrl')] || undefined,
          universityAdmissions: cols[idx('admissionsUrl')] || undefined,
          jupas: cols[idx('jupasUrl')] || undefined,
        },
        dataNote: cols[idx('dataNote')] || 'Imported stub — complete in JSON.',
      }
      byCode.set(code, stub)
    }
  }

  return Array.from(byCode.values())
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
