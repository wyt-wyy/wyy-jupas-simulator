import type { StudentProfile } from '../types'
import { CORE_SUBJECTS, DEFAULT_ELECTIVES } from './grades'

const PROFILE_KEY = 'wyy-jupas-student-profile'
const SHORTLIST_KEY = 'wyy-jupas-shortlist'
const DATA_OVERRIDE_KEY = 'wyy-jupas-programmes-override'

export function createDefaultProfile(): StudentProfile {
  return {
    subjects: [
      { subject: CORE_SUBJECTS[0], grade: '', isCore: true },
      { subject: CORE_SUBJECTS[1], grade: '', isCore: true },
      { subject: CORE_SUBJECTS[2], grade: '', isCore: true },
      { subject: CORE_SUBJECTS[3], grade: '', isCore: true, isCsd: true },
      ...DEFAULT_ELECTIVES.map((subject) => ({ subject, grade: '' as const })),
    ],
  }
}

export function createSampleProfile(): StudentProfile {
  return {
    subjects: [
      { subject: 'Chinese Language', grade: '4', isCore: true },
      { subject: 'English Language', grade: '5', isCore: true },
      { subject: 'Mathematics', grade: '5*', isCore: true },
      { subject: 'Citizenship and Social Development', grade: 'Attained', isCore: true, isCsd: true },
      { subject: 'Physics', grade: '5' },
      { subject: 'Chemistry', grade: '4' },
      { subject: 'Biology', grade: '4' },
      { subject: 'Economics', grade: '5' },
      { subject: 'BAFS', grade: '3' },
      { subject: 'ICT', grade: '4' },
      { subject: 'Geography', grade: '' },
      { subject: 'History', grade: '' },
      { subject: 'Chinese History', grade: '3' },
      { subject: 'Mathematics Extended Module 2 (M2)', grade: '4' },
    ],
  }
}

export function loadProfile(): StudentProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return createDefaultProfile()
    const parsed = JSON.parse(raw) as StudentProfile
    if (!parsed?.subjects?.length) return createDefaultProfile()
    return parsed
  } catch {
    return createDefaultProfile()
  }
}

export function saveProfile(profile: StudentProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
}

export function loadShortlist(): string[] {
  try {
    const raw = localStorage.getItem(SHORTLIST_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as string[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveShortlist(ids: string[]): void {
  localStorage.setItem(SHORTLIST_KEY, JSON.stringify(ids))
}

export function loadProgrammesOverride(): unknown | null {
  try {
    const raw = localStorage.getItem(DATA_OVERRIDE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function saveProgrammesOverride(data: unknown): void {
  localStorage.setItem(DATA_OVERRIDE_KEY, JSON.stringify(data))
}

export function clearProgrammesOverride(): void {
  localStorage.removeItem(DATA_OVERRIDE_KEY)
}
