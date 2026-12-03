import type {
  ChanceTier,
  Programme,
  ProgrammeEvaluation,
  RequirementCheck,
  StudentProfile,
  SubjectRequirement,
  WeightingRule,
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

type ScoredSubject = {
  subject: string
  points: number
  multiplier: number
  weighted: number
}

/**
 * AF-comparable weighted score.
 * Supports fixed subject multipliers, category pick-rules (e.g. best Science ×2),
 * Best 5 / Best 6, HKUST Best-5 + 6th-subject bonus, and CUHK Best-5 with
 * max-N heavier subjects (choose the maximising combination).
 */
export function computeWeightedScore(
  programme: Programme,
  profile: StudentProfile,
): number | null {
  const lookup = subjectLookup(profile)
  const weighting = programme.weighting
  const pool: ScoredSubject[] = []

  for (const [subject, grade] of lookup.entries()) {
    if (subject === 'Citizenship and Social Development') continue
    if (!grade || grade === 'Attained' || grade === 'Not Attained') continue
    const points = gradeToPoints(grade, weighting.customScale, weighting.scoreScale)
    if (points <= 0 && grade === 'U') continue
    pool.push({ subject, points, multiplier: 1, weighted: points })
  }

  if (pool.length === 0) return null

  if (weighting.mode === 'best5_max_heavier') {
    const total = scoreBest5MaxHeavier(pool, weighting)
    return Math.round((total + (weighting.fixedBonus ?? 0)) * 100) / 100
  }

  const assigned = assignMultipliers(pool, weighting)
  assigned.sort((a, b) => b.weighted - a.weighted || b.points - a.points)

  const mode = weighting.mode
  const takeN =
    mode === 'best6' ? 6 : mode === 'best5' || mode === 'best5_plus_6th' ? 5 : assigned.length

  // Prefer listed preferredSubjects into the Best-N pool when present
  const selected: ScoredSubject[] = []
  const used = new Set<string>()
  for (const pref of weighting.preferredSubjects ?? []) {
    const hit = assigned.find((s) => s.subject === pref)
    if (hit && selected.length < takeN) {
      selected.push(hit)
      used.add(hit.subject)
    }
  }
  for (const s of assigned) {
    if (used.has(s.subject)) continue
    if (selected.length >= takeN) break
    selected.push(s)
    used.add(s.subject)
  }

  let total = selected.reduce((sum, s) => sum + s.weighted, 0)

  if (mode === 'best5_plus_6th') {
    const bonusW = weighting.sixthBonusWeight ?? 0.5
    const sixth = assigned.find((s) => !used.has(s.subject))
    if (sixth && bonusW > 0) {
      total += sixth.points * bonusW
    }
  }

  total += weighting.fixedBonus ?? 0
  return Math.round(total * 100) / 100
}

/**
 * CUHK Science-style Best 5: each subject may have a heavier multiplier, but at most
 * `maxHeavierSubjects` of the five may use it. Enumerate combinations and keep the max.
 */
function scoreBest5MaxHeavier(pool: ScoredSubject[], weighting: WeightingRule): number {
  const maxHeavier = weighting.maxHeavierSubjects ?? 3
  const bestN = 5
  const subjects = pool.map((s) => ({
    subject: s.subject,
    points: s.points,
    heavier: weighting.multipliers[s.subject] ?? 1,
  }))

  if (subjects.length <= bestN) {
    return scoreComboMaxHeavier(subjects, maxHeavier)
  }

  let best = 0
  for (const combo of combinations(subjects, bestN)) {
    best = Math.max(best, scoreComboMaxHeavier(combo, maxHeavier))
  }
  return best
}

function scoreComboMaxHeavier(
  combo: { subject: string; points: number; heavier: number }[],
  maxHeavier: number,
): number {
  // Start with all ×1, then add the largest gains from applying heavier weights.
  let total = combo.reduce((sum, s) => sum + s.points, 0)
  const gains = combo
    .filter((s) => s.heavier > 1)
    .map((s) => s.points * (s.heavier - 1))
    .sort((a, b) => b - a)
  for (const g of gains.slice(0, maxHeavier)) total += g
  return total
}

function combinations<T>(arr: T[], k: number): T[][] {
  if (k <= 0) return [[]]
  if (k > arr.length) return []
  const out: T[][] = []
  const walk = (start: number, path: T[]) => {
    if (path.length === k) {
      out.push([...path])
      return
    }
    for (let i = start; i < arr.length; i++) {
      path.push(arr[i])
      walk(i + 1, path)
      path.pop()
    }
  }
  walk(0, [])
  return out
}

function assignMultipliers(pool: ScoredSubject[], weighting: WeightingRule): ScoredSubject[] {
  const remaining = pool.map((s) => ({ ...s }))
  const result: ScoredSubject[] = []
  const used = new Set<string>()

  // 1) Fixed subject multipliers (English×2, Math×2, …)
  for (const s of remaining) {
    const mult = weighting.multipliers[s.subject]
    if (mult != null && mult !== 1) {
      result.push({ ...s, multiplier: mult, weighted: s.points * mult })
      used.add(s.subject)
    }
  }

  // 2) Category rules — pick top N unused subjects from the category
  for (const rule of weighting.categoryRules ?? []) {
    const candidates = remaining
      .filter((s) => !used.has(s.subject) && rule.subjects.includes(s.subject))
      .sort((a, b) => b.points - a.points)
    for (const s of candidates.slice(0, rule.pick)) {
      result.push({ ...s, multiplier: rule.multiplier, weighted: s.points * rule.multiplier })
      used.add(s.subject)
    }
  }

  // 3) Remaining subjects at default multiplier (usually 1)
  const def = weighting.defaultMultiplier ?? 1
  for (const s of remaining) {
    if (used.has(s.subject)) continue
    const mult = weighting.multipliers[s.subject] ?? def
    result.push({ ...s, multiplier: mult, weighted: s.points * mult })
    used.add(s.subject)
  }

  return result
}

/** Preferred AF reference year for chance tiers (multi-year charts stay separate). */
export const TIER_REFERENCE_YEAR = 2025

/**
 * Stats used for chance / tier classification only.
 * Prefer the most recent AF year (2025); if that year has no median/LQ, fall back to the
 * latest earlier year that does. Never averages across years.
 */
export function latestStats(admissions: YearStats[]): YearStats | null {
  const withData = [...admissions]
    .filter((y) => y.median != null || y.lq != null)
    .sort((a, b) => b.year - a.year)
  if (!withData.length) return null
  const preferred = withData.find((y) => y.year === TIER_REFERENCE_YEAR)
  return preferred ?? withData[0]
}

function yearFallbackNote(stats: YearStats): string {
  if (stats.year === TIER_REFERENCE_YEAR) {
    return `Compared to AF ${stats.year} only (not multi-year average).`
  }
  return `AF ${TIER_REFERENCE_YEAR} has no median/LQ for this programme — fell back to latest available year ${stats.year}. Multi-year history on the chart is reference only.`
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
      explanation: `Requirements met. Weighted score ${score}. No AF median/LQ available for ${TIER_REFERENCE_YEAR} or earlier years — treat as reference only.`,
    }
  }

  const median = stats.median
  const lq = stats.lq
  const yearNote = yearFallbackNote(stats)

  if (median != null && score >= median) {
    return {
      tier: 'higher',
      explanation: `Weighted score ${score} is at or above the AF ${stats.year} median (${median}). ${yearNote}`,
    }
  }
  if (lq != null && median != null && score >= lq && score < median) {
    return {
      tier: 'moderate',
      explanation: `Weighted score ${score} sits between the AF ${stats.year} LQ (${lq}) and median (${median}). ${yearNote}`,
    }
  }
  if (lq != null && score >= lq && median == null) {
    return {
      tier: 'moderate',
      explanation: `Weighted score ${score} is at or above the AF ${stats.year} LQ (${lq}). Median N/A. ${yearNote}`,
    }
  }
  if (lq != null && score < lq) {
    return {
      tier: 'less',
      explanation: `Weighted score ${score} is below the AF ${stats.year} LQ (${lq}). ${yearNote}`,
    }
  }
  if (median != null && score < median) {
    return {
      tier: 'less',
      explanation: `Weighted score ${score} is below the AF ${stats.year} median (${median}). LQ not published. ${yearNote}`,
    }
  }
  return {
    tier: 'moderate',
    explanation: `Requirements met. Weighted score ${score}. Limited admissions benchmarks. ${yearNote}`,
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
