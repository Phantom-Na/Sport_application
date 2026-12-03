import { useState } from 'react'
import type { Meal } from '../db/types'
import { AddFoodFlow } from '../foods/AddFoodFlow'
import { addEntry } from './journalRepo'

export function AddFoodToMeal({ meal }: { meal: Meal }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>+ Aliment</button>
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
