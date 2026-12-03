import { useState } from 'react'
import type { CustomFood, FoodRef } from '../db/types'
import { parseDecimal } from '../lib/parseDecimal'
import { saveCustomFood } from './foodsRepo'

type Key = 'kcal' | 'protein' | 'carbs' | 'fat'
const FIELDS: { key: Key; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal / 100 g)' },
  { key: 'protein', label: 'Protéines (g / 100 g)' },
  { key: 'carbs', label: 'Glucides (g / 100 g)' },
  { key: 'fat', label: 'Lipides (g / 100 g)' },
]

const toText = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

export interface SavedCustomFood {
  ref: FoodRef
  name: string
  per100: { kcal: number; protein: number; carbs: number; fat: number }
}

export function CustomFoodForm({
  initial,
  initialName = '',
  onSaved,
  onCancel,
}: {
  initial?: CustomFood
  initialName?: string
  onSaved: (food: SavedCustomFood) => void
  onCancel?: () => void
}) {
  const [name, setName] = useState(initial?.name ?? initialName)
  const [values, setValues] = useState<Record<Key, string>>({
    kcal: toText(initial?.per100.kcal),
    protein: toText(initial?.per100.protein),
    carbs: toText(initial?.per100.carbs),
    fat: toText(initial?.per100.fat),
  })
  const parsed = Object.fromEntries(FIELDS.map(({ key }) => [key, parseDecimal(values[key], { allowZero: true })])) as Record<Key, number | null>
  const valid = name.trim() !== '' && FIELDS.every(({ key }) => parsed[key] !== null)

  const onSave = async () => {
    if (!valid) return
    const per100 = { kcal: parsed.kcal!, protein: parsed.protein!, carbs: parsed.carbs!, fat: parsed.fat! }
    const ref = await saveCustomFood({ id: initial?.id, name, per100 })
    onSaved({ ref, name: name.trim(), per100 })
  }

  return (
    <div className="custom-food-form">
      <p className="muted">Recopie les valeurs pour 100 g indiquées sur l'étiquette.</p>
      <label htmlFor="cf-name">Nom</label>
      <input id="cf-name" value={name} onChange={(e) => setName(e.target.value)} />
      {FIELDS.map(({ key, label }) => (
        <div key={key}>
          <label htmlFor={`cf-${key}`}>{label}</label>
          <input id={`cf-${key}`} inputMode="decimal" value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
        </div>
      ))}
      <div className="row" style={{ marginTop: 16 }}>
        {onCancel && <button onClick={onCancel}>Annuler</button>}
        <button className="primary" disabled={!valid} onClick={onSave}>
          Enregistrer l'aliment
        </button>
      </div>
    </div>
  )
}
