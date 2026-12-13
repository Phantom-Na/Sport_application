import type { MeasureKey, Measurement } from '../db/types'
import { parseDecimal } from '../lib/parseDecimal'

/** Les neuf mesures, de la tête aux pieds, avec un repère pour mesurer au même endroit à chaque fois. */
export const MEASURES: { key: MeasureKey; label: string; hint?: string }[] = [
  { key: 'cou', label: 'Cou' },
  { key: 'epaules', label: 'Épaules', hint: 'au plus large' },
  { key: 'poitrine', label: 'Poitrine', hint: 'sous les aisselles' },
  { key: 'bras', label: 'Bras', hint: 'contracté, au plus large' },
  { key: 'avantBras', label: 'Avant-bras' },
  { key: 'taille', label: 'Taille', hint: 'au nombril' },
  { key: 'hanches', label: 'Hanches' },
  { key: 'cuisse', label: 'Cuisse', hint: 'au plus large' },
  { key: 'mollet', label: 'Mollet', hint: 'au plus large' },
]

export const CM_MIN = 10
export const CM_MAX = 250

/** Champ vide → `undefined` ; de 10 à 250 cm, une décimale au plus ; sinon 'invalid'. */
export function parseCm(text: string): number | undefined | 'invalid' {
  if (text.trim() === '') return undefined
  const n = parseDecimal(text)
  if (n === null || n < CM_MIN || n > CM_MAX || Math.round(n * 10) !== n * 10) return 'invalid'
  return n
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Pour chaque mesure notée au moins une fois : première et dernière valeur (par date), et l'écart s'il y en a deux. */
export function evolution(list: Measurement[]): { key: MeasureKey; label: string; first: number; last: number; delta?: number }[] {
  const byDate = [...list].sort((a, b) => a.date.localeCompare(b.date))
  return MEASURES.flatMap(({ key, label }) => {
    const values = byDate.map((m) => m.cm[key]).filter((v): v is number => v !== undefined)
    if (values.length === 0) return []
    const first = values[0]
    const last = values[values.length - 1]
    return values.length > 1 ? [{ key, label, first, last, delta: round1(last - first) }] : [{ key, label, first, last }]
  })
}

const num = (n: number, digits: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: digits })

export const fmtCm = (n: number): string => `${num(n, 1)} cm`

/** Écart signé : « +1,5 cm », « −2 cm », « = ». */
export function fmtSigned(d: number, unit: string, digits: number): string {
  if (d === 0) return '='
  return `${d > 0 ? '+' : '−'}${num(Math.abs(d), digits)} ${unit}`
}

export const fmtDelta = (d: number): string => fmtSigned(d, 'cm', 1)
