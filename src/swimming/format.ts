import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { bonusLine, formatDuration, formatKm } from '../running/format'
import type { Effort } from '../running/runs'
import { formatMeters } from '../workout/format'
import { paceOf100, type SwimRecordKind } from './swims'

/** Le bonus de la semaine ; ce qui reste à nager s'écrit en mètres sous un kilomètre. */
export const swimBonusLine = (meters: number, goalKm: number, earned: boolean) =>
  bonusLine(meters, goalKm, earned, { next: 'séance', format: (left) => (left < 1000 ? formatMeters(left) : formatKm(left)) })

const pace = (secondsPer100: number) => `${formatDuration(secondsPer100)}${NBSP}/100${NBSP}m`
/** « 2:08 /100 m » */
export const formatPace100 = (swim: Effort) => pace(paceOf100(swim))

export const SWIM_RECORD_NAMES: Record<SwimRecordKind, string> = { distance: 'Plus longue', pace: 'Plus rapide' }
export const formatSwimRecord = (kind: SwimRecordKind, value: number) => (kind === 'distance' ? formatMeters(value) : pace(value))

/** Le bilan d'une séance ; `from` : l'écran où revenir. */
export const swimHref = (id: string, from: string) => `#${ROUTES.swimDone}?id=${id}&retour=${encodeURIComponent(from)}`
