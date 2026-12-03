import type { FoodRef, Nutrients } from '../db/types'

export type CiqualRow = [code: number, name: string, kcal: number, protein: number | null, carbs: number | null, fat: number | null]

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
