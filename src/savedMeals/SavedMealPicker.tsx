import { useLiveQuery } from 'dexie-react-hooks'
import type { SavedMeal } from '../db/types'
import { listSavedMeals } from './savedMealsRepo'

export function useSavedMeals(): SavedMeal[] | undefined {
  return useLiveQuery(listSavedMeals)
}

export function SavedMealPicker({ meals, onPick }: { meals: SavedMeal[]; onPick: (m: SavedMeal) => void }) {
  if (meals.length === 0) return <p className="muted">Aucun repas enregistré pour l'instant.</p>
  return (
    <div className="chips">
      {meals.map((m) => (
        <button key={m.id} className="chip" onClick={() => onPick(m)}>
          {m.name}
        </button>
      ))}
    </div>
  )
}
