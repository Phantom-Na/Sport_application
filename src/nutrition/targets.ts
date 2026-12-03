import type { ActivityLevel, Sex, Targets } from '../db/types'

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  very_high: 1.9,
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sédentaire',
  light: 'Léger',
  moderate: 'Modéré',
  high: 'Élevé',
  very_high: 'Très élevé',
}

export const DEFAULT_SURPLUS_KCAL = 300
export const DEFAULT_PROTEIN_G_PER_KG = 2
export const DEFAULT_FAT_PCT = 25

/** Métabolisme de base, formule de Mifflin-St Jeor. */
export function computeBmr(p: { sex: Sex; weightKg: number; heightCm: number; ageYears: number }): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.ageYears
  return p.sex === 'male' ? base + 5 : base - 161
}

export function computeTargets(p: {
  sex: Sex
  weightKg: number
  heightCm: number
  ageYears: number
  activity: ActivityLevel
  surplusKcal: number
  proteinGPerKg: number
  fatPct: number
}): Targets {
  const kcal = Math.round(computeBmr(p) * ACTIVITY_FACTORS[p.activity] + p.surplusKcal)
  const protein = Math.round(p.proteinGPerKg * p.weightKg)
  const fat = Math.round((kcal * p.fatPct) / 100 / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal, protein, carbs, fat }
}
