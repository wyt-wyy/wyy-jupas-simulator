import type {
  ChanceTier,
  Programme,
  ProgrammeEvaluation,
  RequirementCheck,
  StudentProfile,
  SubjectRequirement,
  YearStats,
} from '../types'
import { gradeToPoints, meetsMinGrade } from './grades'

export interface ScoreGap {
  vsMedianPct: number | null
  vsMedianPts: number | null
}

function subjectLookup(profile: StudentProfile): Map<string, string> {
  const map = new Map<string, string>()
  for (const s of profile.subjects) {
    if (s.grade) map.set(s.subject, s.grade)
  }
  return map
}

function findSubjectGrade(
  lookup: Map<string, string>,
  req: SubjectRequirement,
): { subject: string; grade: string } | null {
  const candidates = [req.subject, ...(req.alternatives ?? [])]
  for (const name of candidates) {
    const g = lookup.get(name)
    if (g) return { subject: name, grade: g }
  }
  return null
}

export function checkRequirements(
  programme: Programme,
  profile: StudentProfile,
): RequirementCheck[] {
  const lookup = subjectLookup(profile)
  const checks: RequirementCheck[] = []
  const { requirements } = programme

  if (requirements.csdRequired) {
    const csd = lookup.get('Citizenship and Social Development') ?? ''
    const ok = csd === 'Attained'
    checks.push({
      ok,
      label: 'Citizenship and Social Development',
      detail: ok ? 'Attained' : `Required: Attained (got ${csd || 'missing'})`,
    })
  }

  for (const req of [...requirements.core, ...requirements.specific]) {
    const found = findSubjectGrade(lookup, req)
    const display = req.label ?? (req.alternatives?.length
      ? `${req.subject} / ${req.alternatives.join(' / ')}`
      : req.subject)
    if (!found) {
      checks.push({
        ok: false,
        label: display,
        detail: `Missing — need ≥ ${req.minGrade}`,
      })
      continue
    }
    const ok = meetsMinGrade(found.grade, req.minGrade)
    checks.push({
      ok,
      label: display,
      detail: ok
        ? `${found.subject}: ${found.grade} (≥ ${req.minGrade})`
        : `${found.subject}: ${found.grade} — need ≥ ${req.minGrade}`,
    })
  }

  if (requirements.electivesMin > 0) {
    const electiveNames = profile.subjects
      .filter((s) => !s.isCore && !s.isCsd && s.grade && s.grade !== 'U')
      .map((s) => s.subject)
    const ok = electiveNames.length >= requirements.electivesMin
    checks.push({
      ok,
      label: `Electives (≥ ${requirements.electivesMin})`,
      detail: ok
        ? `${electiveNames.length} electives provided`
        : `Only ${electiveNames.length} elective(s) with a grade`,
    })
  }

  return checks
}

export function computeWeightedScore(
  programme: Programme,
  profile: StudentProfile,
): number | null {
  const lookup = subjectLookup(profile)
  const { weighting } = programme
  const scored: { subject: string; points: number; weighted: number; preferred: boolean }[] = []

  for (const [subject, grade] of lookup.entries()) {
    if (subject === 'Citizenship and Social Development') continue
    if (!grade || grade === 'Attained' || grade === 'Not Attained') continue
    const points = gradeToPoints(grade, weighting.customScale, weighting.scoreScale)
    if (points <= 0 && grade === 'U') continue
    const mult = weighting.multipliers[subject] ?? 1
    const preferred = weighting.preferredSubjects?.includes(subject) ?? false
    scored.push({ subject, points, weighted: points * mult, preferred })
  }

  if (scored.length === 0) return null

  const n = weighting.mode === 'best6' ? 6 : weighting.mode === 'best5' ? 5 : scored.length

  // Prefer preferred subjects, then highest weighted contribution
  scored.sort((a, b) => {
    if (a.preferred !== b.preferred) return a.preferred ? -1 : 1
    return b.weighted - a.weighted
  })

  // For Best N: take top N by weighted points (after preferring listed subjects into the pool)
  const pool = [...scored].sort((a, b) => b.weighted - a.weighted)
  // Ensure preferred subjects are included if present
  const selected: typeof scored = []
  const used = new Set<string>()
  for (const s of scored.filter((x) => x.preferred)) {
    if (selected.length < n) {
      selected.push(s)
      used.add(s.subject)
    }
  }
  for (const s of pool) {
    if (used.has(s.subject)) continue
    if (selected.length >= n) break
    selected.push(s)
    used.add(s.subject)
  }

  const total = selected.reduce((sum, s) => sum + s.weighted, 0) + (weighting.fixedBonus ?? 0)
  return Math.round(total * 100) / 100
}

export function latestStats(admissions: YearStats[]): YearStats | null {
  const withData = [...admissions]
    .filter((y) => y.median != null || y.lq != null)
    .sort((a, b) => b.year - a.year)
  return withData[0] ?? null
}

export function assignTier(
  meetsRequirements: boolean,
  score: number | null,
  stats: YearStats | null,
): { tier: ChanceTier; explanation: string } {
  if (!meetsRequirements) {
    return {
      tier: 'cannot',
      explanation: 'Does not meet one or more general, core, specific, or combination requirements.',
    }
  }
  if (score == null) {
    return {
      tier: 'less',
      explanation: 'Requirements met, but weighted score could not be calculated from the current grades.',
    }
  }
  if (!stats || (stats.median == null && stats.lq == null)) {
    return {
      tier: 'moderate',
      explanation: `Requirements met. Weighted score ${score}. No comparable admissions median/LQ available — treat as reference only.`,
    }
  }

  const median = stats.median
  const lq = stats.lq

  if (median != null && score >= median) {
    return {
      tier: 'higher',
      explanation: `Weighted score ${score} is at or above the ${stats.year} median (${median}). Historical scores are reference only.`,
    }
  }
  if (lq != null && median != null && score >= lq && score < median) {
    return {
      tier: 'moderate',
      explanation: `Weighted score ${score} sits between the ${stats.year} LQ (${lq}) and median (${median}). Competition and interviews still matter.`,
    }
  }
  if (lq != null && score >= lq && median == null) {
    return {
      tier: 'moderate',
      explanation: `Weighted score ${score} is at or above the ${stats.year} LQ (${lq}). Median N/A.`,
    }
  }
  if (lq != null && score < lq) {
    return {
      tier: 'less',
      explanation: `Weighted score ${score} is below the ${stats.year} LQ (${lq}). Offer chances are tight; banding strategy matters.`,
    }
  }
  if (median != null && score < median) {
    return {
      tier: 'less',
      explanation: `Weighted score ${score} is below the ${stats.year} median (${median}). LQ not published for comparison.`,
    }
  }
  return {
    tier: 'moderate',
    explanation: `Requirements met. Weighted score ${score}. Limited admissions benchmarks available.`,
  }
}

export function evaluateProgramme(
  programme: Programme,
  profile: StudentProfile,
): ProgrammeEvaluation {
  const requirementChecks = checkRequirements(programme, profile)
  const meetsRequirements = requirementChecks.every((c) => c.ok)
  const weightedScore = computeWeightedScore(programme, profile)
  const stats = latestStats(programme.admissions)
  const polyuScale = programme.weighting.scoreScale === 'polyu_reference'
  const scaleMismatch =
    polyuScale &&
    weightedScore != null &&
    stats?.median != null &&
    stats.median > 0 &&
    weightedScore < stats.median * 0.45

  const { tier, explanation } = scaleMismatch
    ? {
        tier: 'moderate' as const,
        explanation:
          'Requirements met. PolyU AF publishes an institution-weighted scale that is not directly comparable to the simplified counselling Best 5 in this app — treat the AF table as reference only and confirm official PolyU weightings.',
      }
    : assignTier(meetsRequirements, weightedScore, stats)

  let vsMedianPct: number | null = null
  let vsMedianPts: number | null = null
  if (
    !scaleMismatch &&
    weightedScore != null &&
    stats?.median != null &&
    stats.median > 0
  ) {
    vsMedianPts = Math.round((weightedScore - stats.median) * 100) / 100
    vsMedianPct = Math.round(((weightedScore - stats.median) / stats.median) * 1000) / 10
  }

  return {
    programme,
    meetsRequirements,
    requirementChecks,
    weightedScore,
    tier,
    explanation,
    referenceYear: stats?.year ?? null,
    referenceMedian: stats?.median ?? null,
    referenceLq: stats?.lq ?? null,
    vsMedianPct,
    vsMedianPts,
  }
}

export function evaluateAll(
  programmes: Programme[],
  profile: StudentProfile,
): ProgrammeEvaluation[] {
  return programmes.map((p) => evaluateProgramme(p, profile))
}
