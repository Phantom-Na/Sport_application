import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { formatKm } from '../running/format'
import type { Effort } from '../running/runs'
import { fmt } from '../workout/format'
import { SUMMITS, allReached, currentSummit, speedOf, type Climbing, type RideRecordKind } from './rides'

/** « 2 784 m » */
export const formatClimb = (meters: number) => `${fmt(meters)}${NBSP}m`

/** « Canigou · 1 835 / 2 784 m » */
export function summitLine(climb: Climbing): string {
  if (allReached(climb)) return `Les ${SUMMITS.length} sommets sont gravis`
  const { name, height } = SUMMITS[currentSummit(climb)]
  return `${name} · ${fmt(climb.here)}${NBSP}/${NBSP}${formatClimb(height)}`
}

/** 23.5 → « 23,5 » */
export const speedNumber = (kmh: number) => kmh.toLocaleString('fr-FR')
/** « 23,5 km/h » */
export const formatSpeed = (ride: Effort) => `${speedNumber(speedOf(ride))}${NBSP}km/h`

export const RIDE_RECORD_NAMES: Record<RideRecordKind, string> = { distance: 'Plus longue', climb: 'Plus grimpée', speed: 'Plus rapide' }
export function formatRideRecord(kind: RideRecordKind, value: number): string {
  if (kind === 'distance') return formatKm(value)
  return kind === 'climb' ? formatClimb(value) : `${speedNumber(value)}${NBSP}km/h`
}

/** Ce qui manque pour l'objectif de la semaine ; l'atteindre n'ajoute pas de mètres. */
export const weekLine = (meters: number, goalKm: number) =>
  meters >= goalKm * 1000 ? 'Objectif de la semaine atteint' : `Encore ${formatKm(goalKm * 1000 - meters)} pour ton objectif`

/** Le bilan d'une sortie ; `from` : l'écran où revenir. */
export const rideHref = (id: string, from: string) => `#${ROUTES.rideDone}?id=${id}&retour=${encodeURIComponent(from)}`
