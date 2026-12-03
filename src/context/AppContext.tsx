import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import starterData from '../data/programmes.json'
import { parseProgrammeDataset } from '../lib/importExport'
import { evaluateAll } from '../lib/scoring'
import {
  clearProgrammesOverride,
  createDefaultProfile,
  createSampleProfile,
  loadProfile,
  loadProgrammesOverride,
  loadShortlist,
  saveProfile,
  saveProgrammesOverride,
  saveShortlist,
} from '../lib/storage'
import type {
  Programme,
  ProgrammeDataset,
  ProgrammeEvaluation,
  StudentProfile,
} from '../types'

interface AppContextValue {
  dataset: ProgrammeDataset
  programmes: Programme[]
  profile: StudentProfile
  setProfile: (profile: StudentProfile) => void
  resetProfile: () => void
  loadSampleProfile: () => void
  shortlist: string[]
  toggleShortlist: (id: string) => void
  reorderShortlist: (ids: string[]) => void
  clearShortlist: () => void
  evaluations: ProgrammeEvaluation[]
  evaluationMap: Map<string, ProgrammeEvaluation>
  replaceDataset: (data: ProgrammeDataset) => void
  resetDataset: () => void
  usingOverride: boolean
}

const AppContext = createContext<AppContextValue | null>(null)

function resolveInitialDataset(): { dataset: ProgrammeDataset; usingOverride: boolean } {
  const override = loadProgrammesOverride()
  if (override) {
    try {
      return { dataset: parseProgrammeDataset(override), usingOverride: true }
    } catch {
      clearProgrammesOverride()
    }
  }
  return { dataset: starterData as unknown as ProgrammeDataset, usingOverride: false }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const initial = resolveInitialDataset()
  const [dataset, setDataset] = useState<ProgrammeDataset>(initial.dataset)
  const [usingOverride, setUsingOverride] = useState(initial.usingOverride)
  const [profile, setProfileState] = useState<StudentProfile>(() => loadProfile())
  const [shortlist, setShortlistState] = useState<string[]>(() => loadShortlist())

  useEffect(() => {
    saveProfile(profile)
  }, [profile])

  useEffect(() => {
    saveShortlist(shortlist)
  }, [shortlist])

  const setProfile = useCallback((next: StudentProfile) => {
    setProfileState(next)
  }, [])

  const resetProfile = useCallback(() => {
    setProfileState(createDefaultProfile())
  }, [])

  const loadSampleProfile = useCallback(() => {
    setProfileState(createSampleProfile())
  }, [])

  const toggleShortlist = useCallback((id: string) => {
    setShortlistState((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  const reorderShortlist = useCallback((ids: string[]) => {
    setShortlistState(ids)
  }, [])

  const clearShortlist = useCallback(() => setShortlistState([]), [])

  const replaceDataset = useCallback((data: ProgrammeDataset) => {
    setDataset(data)
    saveProgrammesOverride(data)
    setUsingOverride(true)
  }, [])

  const resetDataset = useCallback(() => {
    clearProgrammesOverride()
    setDataset(starterData as unknown as ProgrammeDataset)
    setUsingOverride(false)
  }, [])

  const evaluations = useMemo(
    () => evaluateAll(dataset.programmes, profile),
    [dataset.programmes, profile],
  )

  const evaluationMap = useMemo(() => {
    const map = new Map<string, ProgrammeEvaluation>()
    for (const e of evaluations) map.set(e.programme.id, e)
    return map
  }, [evaluations])

  const value: AppContextValue = {
    dataset,
    programmes: dataset.programmes,
    profile,
    setProfile,
    resetProfile,
    loadSampleProfile,
    shortlist,
    toggleShortlist,
    reorderShortlist,
    clearShortlist,
    evaluations,
    evaluationMap,
    replaceDataset,
    resetDataset,
    usingOverride,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
