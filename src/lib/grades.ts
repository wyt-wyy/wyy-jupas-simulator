import type { GradeLabel } from '../types'

export const STANDARD_SCALE: Record<GradeLabel, number> = {
  U: 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '5*': 6,
  '5**': 7,
}

/** Used by many recent AF tables (HKU / CUHK / HKUST / CityU). */
export const EXTENDED85_SCALE: Record<GradeLabel, number> = {
  U: 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5.5,
  '5*': 7,
  '5**': 8.5,
}

export const GRADE_OPTIONS: GradeLabel[] = ['5**', '5*', '5', '4', '3', '2', '1', 'U']

export const CORE_SUBJECTS = ['Chinese Language', 'English Language', 'Mathematics', 'Citizenship and Social Development'] as const

export const DEFAULT_ELECTIVES = [
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'BAFS',
  'ICT',
  'Geography',
  'History',
  'Chinese History',
  'Mathematics Extended Module 2 (M2)',
] as const

export const ALL_ELECTIVE_OPTIONS = [
  ...DEFAULT_ELECTIVES,
  'Mathematics Extended Module 1 (M1)',
  'Visual Arts',
  'Music',
  'Physical Education',
  'Tourism and Hospitality Studies',
  'Design and Applied Technology',
  'Technology and Living',
  'Ethics and Religious Studies',
  'Literature in English',
  'Chinese Literature',
]

export function resolveScale(
  scoreScale?: string,
  customScale?: Partial<Record<GradeLabel, number>>,
): Record<GradeLabel, number> {
  const base =
    scoreScale === 'extended85'
      ? EXTENDED85_SCALE
      : STANDARD_SCALE
  return { ...base, ...customScale }
}

export function gradeToPoints(
  grade: string,
  customScale?: Partial<Record<GradeLabel, number>>,
  scoreScale?: string,
): number {
  if (!grade || grade === 'Attained' || grade === 'Not Attained') return 0
  const scale = resolveScale(scoreScale, customScale)
  return scale[grade as GradeLabel] ?? 0
}

/** Unweighted Best 5 on the standard 5**=7 counselling scale (CSD excluded). */
export function unweightedBest5(subjects: { subject: string; grade: string; isCsd?: boolean }[]): number {
  const points = subjects
    .filter((s) => !s.isCsd && s.subject !== 'Citizenship and Social Development')
    .map((s) => gradeToPoints(s.grade))
    .filter((p) => p > 0)
    .sort((a, b) => b - a)
    .slice(0, 5)
  return points.reduce((sum, p) => sum + p, 0)
}

export function meetsMinGrade(actual: string, min: GradeLabel | 'Attained'): boolean {
  if (min === 'Attained') return actual === 'Attained'
  if (!actual || actual === 'Not Attained' || actual === 'Attained') return false
  return gradeToPoints(actual) >= gradeToPoints(min)
}

export function formatGrade(g: string): string {
  if (!g) return '—'
  return g
}
