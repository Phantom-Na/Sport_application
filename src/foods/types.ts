import type { FoodRef, Nutrients } from '../db/types'

type V = number | null
/** Fibres, sucres, sel, calcium, fer, magnésium, potassium, zinc, vitamines D, C et B12 (pour 100 g). */
export type CiqualExtras = [fiber: V, sugars: V, salt: V, calcium: V, iron: V, magnesium: V, potassium: V, zinc: V, vitD: V, vitC: V, vitB12: V]
/** Une ligne du fichier ; les 11 dernières colonnes manquent dans un fichier d'avant décembre 2026. */
export type CiqualRow = [
  code: number,
  name: string,
  kcal: number,
  protein: V,
  carbs: V,
  fat: V,
  fiber?: V,
  sugars?: V,
  salt?: V,
  calcium?: V,
  iron?: V,
  magnesium?: V,
  potassium?: V,
  zinc?: V,
  vitD?: V,
  vitC?: V,
  vitB12?: V,
]

export interface CiqualFile {
  version: string
  foods: CiqualRow[]
}

export interface Food {
  ref: FoodRef
  name: string
  per100: Nutrients
  source: 'ciqual' | 'custom'
}
