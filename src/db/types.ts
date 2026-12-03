export type FoodRef = `ciqual:${number}` | `custom:${string}`
export interface Nutrients {
  kcal: number
  protein: number | null
  carbs: number | null
  fat: number | null
}
export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high'
export interface Targets {
  kcal: number
  protein: number
  carbs: number
  fat: number
}
export interface Profile {
  id: 'me'
  sex: Sex
  birthDate: string
  heightCm: number
  activity: ActivityLevel
  surplusKcal: number
  proteinGPerKg: number
  fatPct: number
  targets: Targets | null
  manualTargets: boolean
}
export interface CustomFood {
  id: string
  name: string
  per100: Nutrients
}
export interface Portion {
  id: string
  foodRef: FoodRef
  name: string
  grams: number
}
export interface Favorite {
  foodRef: FoodRef
}
/** date 'AAAA-MM-JJ', time 'HH:MM' */
export interface Meal {
  id: string
  date: string
  name: string
  time: string
}
export interface Entry {
  id: string
  mealId: string
  foodRef: FoodRef
  foodName: string
  grams: number
  per100: Nutrients
  createdAt: number
}
export interface SavedMealItem {
  foodRef: FoodRef
  foodName: string
  grams: number
  per100: Nutrients
}
export interface SavedMeal {
  id: string
  name: string
  items: SavedMealItem[]
}
export interface Expenditure {
  date: string
  kcal: number
}
export interface WeighIn {
  id: string
  date: string
  kg: number
}
/** value : date ISO */
export interface MetaRow {
  key: 'firstUseAt' | 'lastBackupAt'
  value: string
}
