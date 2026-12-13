import { EXTRA_KEYS, MICRO_KEYS, type DetailKey, type MicroKey, type Nutrients, type PartialKey } from '../db/types'

export interface NutrientTotals {
  kcal: number
  protein: number
  carbs: number
  fat: number
  incomplete: boolean
}

/** Somme d'une valeur facultative : `known` si au moins un élément l'a ; `incomplete` si un élément ne l'a pas ou l'a en partie. */
export interface OptionalTotal {
  total: number
  known: boolean
  incomplete: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100
const scale = (v: number | null, grams: number) => (v === null ? null : round2((v * grams) / 100))
const isMicro = (k: PartialKey): k is MicroKey => (MICRO_KEYS as readonly string[]).includes(k)

/** Une valeur, absente ou non renseignée → `null`. */
export function valueOf(n: Nutrients, k: PartialKey): number | null {
  const v = isMicro(k) ? n.micros?.[k] : n[k]
  return v ?? null
}

/** Met à l'échelle chaque valeur présente ; n'ajoute aucune clé absente et garde la marque « partielle ». */
export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const out: Nutrients = {
    kcal: round2((per100.kcal * grams) / 100),
    protein: scale(per100.protein, grams),
    carbs: scale(per100.carbs, grams),
    fat: scale(per100.fat, grams),
  }
  for (const k of EXTRA_KEYS) if (per100[k] !== undefined) out[k] = scale(per100[k] ?? null, grams)
  if (per100.micros) {
    const micros: Nutrients['micros'] = {}
    for (const k of MICRO_KEYS) if (per100.micros[k] !== undefined) micros[k] = scale(per100.micros[k] ?? null, grams)
    out.micros = micros
  }
  if (per100.partial) out.partial = [...per100.partial]
  return out
}

/** Additionne ; une valeur non renseignée (ou partielle) compte pour ce qu'elle a et rend le total « incomplet ». */
export function sumNutrients(items: Nutrients[]): NutrientTotals {
  const t: NutrientTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0, incomplete: false }
  for (const n of items) {
    t.kcal += n.kcal
    for (const k of ['protein', 'carbs', 'fat'] as const) {
      const v = n[k]
      if (v === null || n.partial?.includes(k)) t.incomplete = true
      if (v !== null) t[k] += v
    }
  }
  return { ...t, kcal: round2(t.kcal), protein: round2(t.protein), carbs: round2(t.carbs), fat: round2(t.fat) }
}

/** Total d'une valeur du détail (fibres, sucres, sel, vitamines et minéraux). */
export function sumOptional(items: Nutrients[], k: DetailKey): OptionalTotal {
  let total = 0
  let known = false
  let incomplete = false
  for (const n of items) {
    const v = valueOf(n, k)
    if (v === null) incomplete = true
    else {
      known = true
      total += v
      if (n.partial?.includes(k)) incomplete = true
    }
  }
  return { total: round2(total), known, incomplete }
}
