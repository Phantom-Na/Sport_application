import type { PhotoPose, ProgressPhoto, WeighIn } from '../db/types'
import { daysBetween } from '../lib/dates'
import { fmtSigned } from './measures'

export const POSES: { key: PhotoPose; label: string; of: string }[] = [
  { key: 'face', label: 'Face', of: 'de face' },
  { key: 'profil', label: 'Profil', of: 'de profil' },
  { key: 'dos', label: 'Dos', of: 'de dos' },
]

/** Image en grand et vignette : grand côté en pixels, et qualité JPEG. */
export const FULL_MAX = 1080
export const THUMB_MAX = 240
export const JPEG_QUALITY = 0.75

/** Taille réduite pour que le grand côté tienne dans `max`, proportions gardées ; jamais agrandie. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export interface PhotoDay {
  date: string
  byPose: Partial<Record<PhotoPose, ProgressPhoto>>
}

/** Les photos rangées par date (la plus récente d'abord), puis par pose. */
export function photoDays(photos: ProgressPhoto[]): PhotoDay[] {
  const days = new Map<string, PhotoDay>()
  for (const p of photos) {
    const day = days.get(p.date) ?? { date: p.date, byPose: {} }
    day.byPose[p.pose] = p
    days.set(p.date, day)
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date))
}

/** Dates et pose proposées dans « Comparer » : la plus ancienne et la plus récente, la première pose présente aux deux. */
export function compareDefaults(photos: ProgressPhoto[]): { before: string; after: string; pose: PhotoPose } | undefined {
  const days = photoDays(photos)
  if (days.length < 2) return undefined
  const after = days[0]
  const before = days[days.length - 1]
  const both = POSES.find((p) => before.byPose[p.key] && after.byPose[p.key])
  const pose = both ?? POSES.find((p) => before.byPose[p.key])!
  return { before: before.date, after: after.date, pose: pose.key }
}

/** La pesée la plus proche de cette date, à `maxDays` jours au plus. */
export function nearestWeighIn(date: string, weighIns: WeighIn[], maxDays = 3): WeighIn | undefined {
  let best: WeighIn | undefined
  let bestGap = Infinity
  for (const w of weighIns) {
    const gap = Math.abs(daysBetween(date, w.date))
    if (gap <= maxDays && gap < bestGap) {
      best = w
      bestGap = gap
    }
  }
  return best
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

/** « +2,4 kg en 12 semaines », « −0,5 kg en 5 jours », « = en 1 semaine ». */
export function weightGapText(a: WeighIn, b: WeighIn): string {
  const gap = fmtSigned(Math.round((b.kg - a.kg) * 100) / 100, 'kg', 2)
  const days = Math.abs(daysBetween(a.date, b.date))
  if (days === 0) return gap
  const span = days >= 7 ? plural(Math.max(1, Math.round(days / 7)), 'semaine', 'semaines') : plural(days, 'jour', 'jours')
  return `${gap} en ${span}`
}

/** Place des photos dans la sauvegarde : « environ 12 Mo », « moins d’1 Mo ». */
export function photosSizeText(bytes: number): string {
  return bytes < 1_000_000 ? 'moins d’1 Mo' : `environ ${Math.round(bytes / 1_000_000)} Mo`
}

/** « 12 déc. 2026 ». */
export const fmtDay = (dateKey: string): string =>
  new Date(`${dateKey}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
