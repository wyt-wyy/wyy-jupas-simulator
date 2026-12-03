export type GradeLabel = 'U' | '1' | '2' | '3' | '4' | '5' | '5*' | '5**'
export type CsdStatus = 'Attained' | 'Not Attained'

export type ChanceTier =
  | 'higher'
  | 'moderate'
  | 'less'
  | 'cannot'

export const TIER_LABELS: Record<ChanceTier, string> = {
  higher: 'Higher Chances',
  moderate: 'Moderate Chances',
  less: 'Less Chances',
  cannot: 'Cannot Enter',
}

export const TIER_HINTS: Record<ChanceTier, string> = {
  higher: 'Safe / above median',
  moderate: 'Around median / LQ–median',
  less: 'Below LQ / tight',
  cannot: 'Fails entry requirements',
}

export interface SubjectGrade {
  subject: string
  grade: GradeLabel | CsdStatus | ''
  isCore?: boolean
  isCsd?: boolean
}

export interface StudentProfile {
  subjects: SubjectGrade[]
}

export interface SubjectRequirement {
  subject: string
  minGrade: GradeLabel | 'Attained'
  /** Alternative subjects that can satisfy this slot (e.g. M1|M2) */
  alternatives?: string[]
  label?: string
}

export type ScoreScaleId = 'standard7' | 'extended85' | 'polyu_reference' | 'custom'

/** Pick top N subjects from a category and apply a shared multiplier (HKUST-style). */
export interface CategoryWeightRule {
  id: string
  subjects: string[]
  multiplier: number
  pick: number
}

export interface WeightingRule {
  mode: 'best5' | 'best6' | 'best5_plus_6th' | 'best5_max_heavier' | 'custom'
  /** Human-readable scale note, e.g. "5**=7 … 1=1" */
  scaleNote: string
  /** Named counselling scale used when customScale is absent */
  scoreScale?: ScoreScaleId
  /** Optional custom grade→point map; defaults from scoreScale */
  customScale?: Partial<Record<GradeLabel, number>>
  /** Subject multipliers keyed by subject name */
  multipliers: Record<string, number>
  /** Prefer these subjects when selecting Best N */
  preferredSubjects?: string[]
  /** Category pick-rules applied after fixed subject multipliers */
  categoryRules?: CategoryWeightRule[]
  /** Multiplier for subjects not covered by multipliers / categoryRules */
  defaultMultiplier?: number
  /** Weight of the 6th-best subject when mode is best5_plus_6th (HKUST bonus) */
  sixthBonusWeight?: number
  /**
   * CUHK-style Best 5: at most this many subjects may use multipliers &gt; 1;
   * choose the Best-5 + heavier combo that maximises the total (e.g. JS4601 → 3).
   */
  maxHeavierSubjects?: number
  /** Short official-style formula summary stored in JSON */
  formulaNote?: string
  bonusNote?: string
  fixedBonus?: number
  /** Provenance for official overlays */
  source?: string
}

/** Per-subject DSE level published in AF tables (median/LQ/UQ applicants). */
export interface SubjectLevelStat {
  subject: string
  median: string | null
  lq: string | null
  uq: string | null
}

export interface YearStats {
  year: number
  median: number | null
  lq: number | null
  uq: number | null
  intake: number | null
  offers: number | null
  scaleNote?: string
  /** AF per-subject grade levels when the PDF publishes them; empty if N/A */
  subjectLevels?: SubjectLevelStat[]
}

export interface Programme {
  id: string
  jupasCode: string
  name: string
  nameZh?: string
  university: string
  universityShort: string
  faculty: string
  discipline: string
  intro: string
  highlights: string[]
  requirements: {
    csdRequired: boolean
    core: SubjectRequirement[]
    specific: SubjectRequirement[]
    electivesMin: number
    notes?: string
  }
  weighting: WeightingRule
  admissions: YearStats[]
  links: {
    programme?: string
    universityAdmissions?: string
    jupas?: string
  }
  /** Placeholder flag — replace with official school/JUPAS figures */
  dataNote?: string
}

export interface RequirementCheck {
  ok: boolean
  label: string
  detail: string
}

export interface ProgrammeEvaluation {
  programme: Programme
  meetsRequirements: boolean
  requirementChecks: RequirementCheck[]
  weightedScore: number | null
  tier: ChanceTier
  explanation: string
  referenceYear: number | null
  referenceMedian: number | null
  referenceLq: number | null
  vsMedianPct: number | null
  vsMedianPts: number | null
}

export interface ProgrammeDataset {
  meta: {
    title: string
    version: string
    updated: string
    disclaimer: string
  }
  programmes: Programme[]
}
