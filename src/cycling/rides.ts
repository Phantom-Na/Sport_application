import type { Ride } from '../db/types'
import { runsInOrder, startOf, type Effort } from '../running/runs'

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

export interface Climbing {
  /** Mètres grimpés depuis la première sortie. */
  total: number
  /** Nombre de sommets gravis. */
  reached: number
  /** Mètres déjà montés sur le sommet suivant. */
  here: number
  /** Pour chaque sommet gravi : le jour, et le nombre de sorties qu'il a demandées. */
  reachedOn: string[]
  outings: number[]
}

/** La montée, recalculée depuis toutes les sorties dans l'ordre des départs. */
export function climbing(rides: Ride[]): Climbing {
  const c: Climbing = { total: 0, reached: 0, here: 0, reachedOn: [], outings: [] }
  let outings = 0
  for (const { climb, date } of runsInOrder(rides)) {
    if (!climb) continue
    outings++
    c.total += climb
    c.here += climb
    while (c.reached < SUMMITS.length && c.here >= SUMMITS[c.reached].height) {
      c.here -= SUMMITS[c.reached].height
      c.reached++
      c.reachedOn.push(date)
      c.outings.push(outings)
      // Les mètres en trop comptent déjà pour le sommet suivant.
      outings = c.here > 0 ? 1 : 0
    }
  }
  return c
}

/** Rang du sommet en cours ; l'Everest quand tout est gravi. */
export const currentSummit = (c: Climbing) => Math.min(c.reached, SUMMITS.length - 1)
export const allReached = (c: Climbing) => c.reached === SUMMITS.length

/** Kilomètres par heure, à 0,1 près comme à l'affichage. */
export const speedOf = ({ meters, seconds }: Effort): number => Math.round((meters * 36) / seconds) / 10

/** En dessous, la vitesse moyenne ne compte pas comme record : une descente suffirait. */
const MIN_TIMED_METERS = 10_000

export type RideRecordKind = 'distance' | 'climb' | 'speed'
export const RIDE_RECORDS: RideRecordKind[] = ['distance', 'climb', 'speed']
export interface RideRecord {
  kind: RideRecordKind
  value: number
  previous: number
}

/** Les meilleures marques, et les records battus par chaque sortie (la première marque n'en est pas un). */
export function rideRecords(rides: Ride[]): { best: Partial<Record<RideRecordKind, number>>; beaten: Map<string, RideRecord[]> } {
  const best: Partial<Record<RideRecordKind, number>> = {}
  const beaten = new Map<string, RideRecord[]>()
  for (const r of runsInOrder(rides)) {
    const marks = { distance: r.meters, climb: r.climb, speed: r.meters >= MIN_TIMED_METERS ? speedOf(r) : undefined }
    beaten.set(
      r.id,
      RIDE_RECORDS.flatMap((kind) => {
        const value = marks[kind]
        const previous = best[kind]
        if (!value || (previous !== undefined && value <= previous)) return []
        best[kind] = value
        return previous === undefined ? [] : [{ kind, value, previous }]
      }),
    )
  }
  return { best, beaten }
}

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
