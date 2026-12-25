import { useState } from 'react'
import type { Meal } from '../db/types'
import { AddFoodFlow } from '../foods/AddFoodFlow'
import { addEntry } from './journalRepo'

/** Ajoute des aliments au repas ; `compact` : le « + » d'une tuile fermée. */
export function AddFoodToMeal({ meal, compact = false }: { meal: Meal; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {compact ? (
        <button className="tile-side" aria-label={`Ajouter un aliment à ${meal.name}`} onClick={() => setOpen(true)}>
          <span aria-hidden="true">+</span>
        </button>
      ) : (
        <button onClick={() => setOpen(true)}>+ Aliment</button>
      )}
      {open && (
        <AddFoodFlow
          onAdd={async (food, grams) => {
            await addEntry(meal.id, food, grams)
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
