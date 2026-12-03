import { useState } from 'react'
import type { Meal } from '../db/types'
import { SavedMealPicker, useSavedMeals } from '../savedMeals/SavedMealPicker'
import { addSavedMealToMeal } from '../savedMeals/savedMealsRepo'

export function AddSavedMealToMeal({ meal }: { meal: Meal }) {
  const [open, setOpen] = useState(false)
  const saved = useSavedMeals() ?? []
  return (
    <>
      <button onClick={() => setOpen(!open)} aria-expanded={open}>
        + Repas enregistré
      </button>
      {open && (
        <div style={{ flexBasis: '100%' }}>
          <SavedMealPicker
            meals={saved}
            onPick={async (m) => {
              await addSavedMealToMeal(m.id, meal.id)
              setOpen(false)
            }}
          />
        </div>
      )}
    </>
  )
}
