import type { WeightingRule } from '../types'

const EXT: WeightingRule['scoreScale'] = 'extended85'

const SCI = [
  'Physics',
  'Chemistry',
  'Biology',
  'Mathematics Extended Module 1 (M1)',
  'Mathematics Extended Module 2 (M2)',
]
const SCI_ICT = [...SCI, 'ICT', 'Design and Applied Technology']

/**
 * Runtime weighting overlays (mirrors scripts/rebuild_programmes.py).
 * Prefer baked `programme.weighting` from programmes.json; use this when rebuilding
 * or overriding a thin import.
 */
export function resolveWeighting(
  universityShort: string,
  jupasCode: string,
  discipline: string,
  existing?: WeightingRule,
): WeightingRule {
  if (existing?.formulaNote && existing.scoreScale) return existing
  if (universityShort === 'HKUST') return hkustWeighting(jupasCode, discipline)
  return (
    existing ?? {
      mode: 'best5',
      scoreScale: 'standard7',
      scaleNote: 'Standard DSE: 5**=7 … 1=1',
      multipliers: {},
      formulaNote: 'Best 5 counselling default.',
    }
  )
}

function hkustWeighting(code: string, discipline: string): WeightingRule {
  if (
    code.startsWith('JS52') ||
    code === 'JS5711' ||
    code === 'JS5901' ||
    (discipline === 'Engineering' && !code.startsWith('JS53'))
  ) {
    return {
      mode: 'best5_plus_6th',
      scoreScale: EXT,
      scaleNote: 'HKUST: 5**=8.5, 5*=7, 5=5.5, 4=4, 3=3, 2=2. Best 5 + 6th-subject bonus.',
      multipliers: { 'English Language': 2, Mathematics: 2 },
      categoryRules: [{ id: 'sci_ict', subjects: SCI_ICT, multiplier: 2, pick: 1 }],
      defaultMultiplier: 1,
      sixthBonusWeight: 0.5,
      formulaNote:
        'HKUST Engineering-style: English×2 + Mathematics×2 + best Science/ICT/M1/M2×2 + best 2 other subjects×1 + 0.5×6th subject (AF-comparable approximation).',
    }
  }
  if (code.startsWith('JS53') || discipline === 'Business') {
    return {
      mode: 'best6',
      scoreScale: EXT,
      scaleNote: 'HKUST: 5**=8.5 … 2=2.',
      multipliers: { 'English Language': 2, Mathematics: 2 },
      categoryRules: [],
      defaultMultiplier: 1,
      sixthBonusWeight: 0,
      formulaNote: 'HKUST Business-style: English×2 + Mathematics×2 + best 4 other subjects (6 subjects).',
    }
  }
  if (code === 'JS5412') {
    return {
      mode: 'best6',
      scoreScale: EXT,
      scaleNote: 'HKUST: 5**=8.5 … 2=2.',
      multipliers: { 'English Language': 2, Mathematics: 2 },
      categoryRules: [
        {
          id: 'm1m2',
          subjects: ['Mathematics Extended Module 1 (M1)', 'Mathematics Extended Module 2 (M2)'],
          multiplier: 2,
          pick: 1,
        },
      ],
      defaultMultiplier: 1,
      formulaNote: 'HKUST QSA-style: English×2 + Mathematics×2 (+ M1/M2 preference) + best other subjects.',
    }
  }
  if (code === 'JS5411' || discipline === 'Social Sciences' || discipline === 'Arts & Humanities') {
    return {
      mode: 'best6',
      scoreScale: EXT,
      scaleNote: 'HKUST: 5**=8.5 … 2=2.',
      multipliers: { 'English Language': 2, 'Chinese Language': 1.5 },
      defaultMultiplier: 1,
      sixthBonusWeight: 0,
      formulaNote: 'HKUST HSS-style: English×2 + Chinese×1.5 + best 4 other subjects (6 subjects).',
    }
  }
  return {
    mode: 'best5_plus_6th',
    scoreScale: EXT,
    scaleNote: 'HKUST: 5**=8.5, 5*=7, 5=5.5, 4=4, 3=3, 2=2. Best 5 + 6th-subject bonus.',
    multipliers: { 'English Language': 1.5, Mathematics: 2 },
    categoryRules: [{ id: 'science', subjects: SCI, multiplier: 2, pick: 1 }],
    defaultMultiplier: 1,
    sixthBonusWeight: 0.5,
    formulaNote:
      'HKUST Science-style: English×1.5 + Mathematics×2 + best Science/M1/M2×2 + best 2 other subjects×1 + 0.5×6th subject. Matches AF highest-attainable weight totals (~7.5–8).',
  }
}
