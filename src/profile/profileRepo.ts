import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Profile, Targets } from '../db/types'
import { ageFromBirthDate } from '../lib/dates'
import { computeTargets } from '../nutrition/targets'
import { latestWeighIn } from '../weight/weightRepo'

export class NoWeighInError extends Error {
  constructor() {
    super("Ajoute d'abord une pesée.")
  }
}

export async function getProfile(): Promise<Profile | undefined> {
  return db.profile.get('me')
}

export async function saveProfile(p: Profile): Promise<void> {
  await db.profile.put(p)
}

export async function recalculateTargets(today: Date): Promise<Targets> {
  const p = await getProfile()
  if (!p) throw new Error('Profil incomplet')
  const w = await latestWeighIn()
  if (!w) throw new NoWeighInError()
  const targets = computeTargets({
    sex: p.sex,
    weightKg: w.kg,
    heightCm: p.heightCm,
    ageYears: ageFromBirthDate(p.birthDate, today),
    activity: p.activity,
    surplusKcal: p.surplusKcal,
    proteinGPerKg: p.proteinGPerKg,
    fatPct: p.fatPct,
  })
  await db.profile.put({ ...p, targets, manualTargets: false })
  return targets
}

export async function setManualTargets(t: Targets): Promise<void> {
  const p = await getProfile()
  if (!p) throw new Error('Profil incomplet')
  await db.profile.put({ ...p, targets: t, manualTargets: true })
}

export function useTargets(): Targets | null {
  return useLiveQuery(async () => (await db.profile.get('me'))?.targets ?? null) ?? null
}
