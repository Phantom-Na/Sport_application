import type { Swim } from '../db/types'
import { kmXp, startOf, type Effort } from '../running/runs'

/** Secondes aux 100 m, arrondies comme à l'affichage. */
export const paceOf100 = ({ meters, seconds }: Effort): number => Math.round((seconds * 100) / meters)

/** En dessous, une séance est gardée mais ne rapporte pas les 100 XP. */
export const MIN_COUNTED_SWIM = 200
/** En dessous, l'allure ne compte pas comme record : un sprint suffirait. */
export const MIN_TIMED_METERS = 400

export type SwimRecordKind = 'distance' | 'pace'
export const SWIM_RECORDS: SwimRecordKind[] = ['distance', 'pace']

export const { gains: swimGains, best: bestSwims, progress: swimProgress, weekBonus: swimWeekBonus } = kmXp<Swim, SwimRecordKind>({
  minMeters: MIN_COUNTED_SWIM,
  kinds: SWIM_RECORDS,
  lower: ['pace'],
  marksOf: (s) => ({ distance: s.meters, ...(s.meters >= MIN_TIMED_METERS ? { pace: paceOf100(s) } : {}) }),
})

const MAX_METERS = 50_000
/** Allures possibles, en secondes aux 100 m : au-delà, c'est une faute de frappe (un zéro en trop ou en moins). */
const FASTEST = 42
const SLOWEST = 900

/** Pourquoi une séance ne peut pas être enregistrée, ou `null`. */
export function swimProblem(s: Effort & Pick<Swim, 'date' | 'time'>, now: Date): string | null {
  if (s.meters > MAX_METERS) return 'La distance est limitée à 50 km.'
  const pace = (s.seconds * 100) / s.meters
  if (pace < FASTEST || pace > SLOWEST) return 'Cette allure semble impossible. Vérifie la distance et la durée.'
  if (startOf(s) > now) return 'Le départ est dans le futur.'
  return null
}
