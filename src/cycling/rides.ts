import type { Ride } from '../db/types'
import { recordsOf } from '../running/records'
import { runsInOrder, startOf, type Effort } from '../running/runs'
import { currentStage, passStages, type Stages } from '../workout/stages'

/** Les sommets à gravir l'un après l'autre, chacun depuis zéro ; altitudes en mètres. */
export const SUMMITS = [
  { name: 'Butte Montmartre', height: 130 },
  { name: 'Puy de Dôme', height: 1465 },
  { name: 'Mont Ventoux', height: 1910 },
  { name: 'Canigou', height: 2784 },
  { name: 'Mont Fuji', height: 3776 },
  { name: 'Cervin', height: 4478 },
  { name: 'Mont Blanc', height: 4806 },
  { name: 'Kilimandjaro', height: 5895 },
  { name: 'Denali', height: 6190 },
  { name: 'Aconcagua', height: 6961 },
  { name: 'K2', height: 8611 },
  { name: 'Everest', height: 8849 },
]

/** La montée, recalculée depuis toutes les sorties qui grimpent, dans l'ordre des départs. */
export const climbing = (rides: Ride[]): Stages =>
  passStages(
    runsInOrder(rides).flatMap(({ date, climb }) => (climb ? [{ date, meters: climb }] : [])),
    SUMMITS.map((s) => s.height),
  )

/** Rang du sommet en cours ; l'Everest quand tout est gravi. */
export const currentSummit = (c: Stages) => currentStage(c, SUMMITS.length)
export const allReached = (c: Stages) => c.reached === SUMMITS.length

/** Kilomètres par heure, à 0,1 près comme à l'affichage. */
export const speedOf = ({ meters, seconds }: Effort): number => Math.round((meters * 36) / seconds) / 10

/** En dessous, la vitesse moyenne ne compte pas comme record : une descente suffirait. */
const MIN_TIMED_METERS = 10_000

export type RideRecordKind = 'distance' | 'climb' | 'speed'
export const RIDE_RECORDS: RideRecordKind[] = ['distance', 'climb', 'speed']

/** Les meilleures marques, et les records battus par chaque sortie. */
export const rideRecords = (rides: Ride[]) =>
  recordsOf(runsInOrder(rides), RIDE_RECORDS, (r) => ({
    distance: r.meters,
    ...(r.climb ? { climb: r.climb } : {}),
    ...(r.meters >= MIN_TIMED_METERS ? { speed: speedOf(r) } : {}),
  }))

const MAX_METERS = 500_000
/** Vitesses possibles, en km/h : au-delà, c'est une faute de frappe. */
const SLOWEST = 3
const FASTEST = 70
/** Mètres grimpés par kilomètre : les cols les plus durs d'Europe sont juste en dessous. */
const STEEPEST = 120
/** Mètres grimpés par heure : un professionnel dans un col. Arrête « 5200 » tapé pour « 520 » sur une longue sortie. */
const FASTEST_CLIMB = 1600

/** Pourquoi une sortie ne peut pas être enregistrée, ou `null`. */
export function rideProblem(r: Effort & Pick<Ride, 'date' | 'time' | 'climb'>, now: Date): string | null {
  if (r.meters > MAX_METERS) return 'La distance est limitée à 500 km.'
  const speed = (r.meters * 3.6) / r.seconds
  if (speed < SLOWEST || speed > FASTEST) return 'Cette vitesse semble impossible. Vérifie la distance et la durée.'
  const climb = r.climb ?? 0
  if (climb * 1000 > STEEPEST * r.meters || climb * 3600 > FASTEST_CLIMB * r.seconds)
    return 'Ce dénivelé semble impossible. Vérifie la distance et les mètres grimpés.'
  if (startOf(r) > now) return 'Le départ est dans le futur.'
  return null
}
