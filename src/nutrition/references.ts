import type { MicroKey, Sex } from '../db/types'
import { ageFromBirthDate } from '../lib/dates'

/** Fibres : 30 g par jour (ANSES / PNNS, adultes). */
export const FIBER_TARGET_G = 30
/** Sel : 5 g par jour au plus (OMS). */
export const SALT_MAX_G = 5

export const MICRO_LABELS: Record<MicroKey, { label: string; unit: 'mg' | 'µg' }> = {
  calcium: { label: 'Calcium', unit: 'mg' },
  iron: { label: 'Fer', unit: 'mg' },
  magnesium: { label: 'Magnésium', unit: 'mg' },
  potassium: { label: 'Potassium', unit: 'mg' },
  zinc: { label: 'Zinc', unit: 'mg' },
  vitD: { label: 'Vitamine D', unit: 'µg' },
  vitC: { label: 'Vitamine C', unit: 'mg' },
  vitB12: { label: 'Vitamine B12', unit: 'µg' },
}

/**
 * Références ANSES 2021 pour un adulte, selon le sexe (et l'âge pour le calcium : 1 000 mg jusqu'à 24 ans, avant
 * 18 ans aussi ; 950 mg ensuite). Fer : pertes menstruelles faibles à normales. Zinc : apport moyen en phytates
 * (600 mg par jour). `null` sans profil.
 */
export function microReferences(p: { sex: Sex; birthDate: string } | undefined, today: Date): Record<MicroKey, number> | null {
  if (!p) return null
  const male = p.sex === 'male'
  return {
    calcium: ageFromBirthDate(p.birthDate, today) <= 24 ? 1000 : 950,
    iron: 11,
    magnesium: male ? 380 : 300,
    potassium: 3500,
    zinc: male ? 11.7 : 9.3,
    vitD: 15,
    vitC: 110,
    vitB12: 4,
  }
}
