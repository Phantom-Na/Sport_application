import { useState } from 'react'
import type { SavedMeal, SavedMealItem } from '../db/types'
import { AddFoodFlow } from '../foods/AddFoodFlow'
import { parseDecimal } from '../lib/parseDecimal'
import { scaleNutrients, sumNutrients } from '../nutrition/nutrients'
import { useSavedMeals } from './SavedMealPicker'
import { addItemToSavedMeal, createSavedMeal, deleteSavedMeal, renameSavedMeal, updateSavedMealItems } from './savedMealsRepo'

function ItemRow({ item, onChange, onRemove }: { item: SavedMealItem; onChange: (grams: number) => void; onRemove: () => void }) {
  const [text, setText] = useState(String(item.grams).replace('.', ','))
  return (
    <li>
      <span className="entry-name">{item.foodName}</span>
      <input
        aria-label={`Grammes de ${item.foodName}`}
        inputMode="decimal"
        style={{ width: 80, flex: 'none' }}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const g = parseDecimal(text)
          if (g === null) setText(String(item.grams).replace('.', ','))
          else if (g !== item.grams) onChange(g)
        }}
      />
      <span className="muted small">g</span>
      <button className="icon danger" aria-label={`Retirer ${item.foodName}`} onClick={onRemove}>
        ✕
      </button>
    </li>
  )
}

function SavedMealCard({ meal, onAddFoods }: { meal: SavedMeal; onAddFoods: () => void }) {
  const totals = sumNutrients(meal.items.map((i) => scaleNutrients(i.per100, i.grams)))
  const setItems = (items: SavedMealItem[]) => updateSavedMealItems(meal.id, items)
  return (
    <section className="card">
      <h2 style={{ margin: '4px 0' }}>{meal.name}</h2>
      <p className="muted small">
        {Math.round(totals.kcal)} kcal · {Math.round(totals.protein)} g prot.
      </p>
      <ul className="list">
        {meal.items.map((item, idx) => (
          <ItemRow
            key={`${item.foodRef}-${idx}`}
            item={item}
            onChange={(grams) => setItems(meal.items.map((it, j) => (j === idx ? { ...it, grams } : it)))}
            onRemove={() => setItems(meal.items.filter((_, j) => j !== idx))}
          />
        ))}
      </ul>
      <div className="meal-actions">
        <button onClick={onAddFoods}>+ Aliment</button>
        <button
          onClick={() => {
            const name = window.prompt('Nouveau nom', meal.name)
            if (name && name.trim()) renameSavedMeal(meal.id, name)
          }}
        >
          Renommer
        </button>
        <button
          className="danger"
          onClick={() => {
            if (window.confirm(`Supprimer « ${meal.name} » ?`)) deleteSavedMeal(meal.id)
          }}
        >
          Supprimer
        </button>
      </div>
    </section>
  )
}

export function SavedMealsPage() {
  const meals = useSavedMeals() ?? []
  const [addingTo, setAddingTo] = useState<string | null>(null)

  const onNew = async () => {
    const name = window.prompt('Nom du repas enregistré')
    if (!name || !name.trim()) return
    setAddingTo(await createSavedMeal(name, []))
  }

  return (
    <main className="page">
      <h1>Mes repas enregistrés</h1>
      <p className="muted">Ajoute un repas habituel en un geste depuis « + Nouveau repas ».</p>
      {meals.length === 0 && <p className="muted">Aucun repas enregistré pour l'instant. Tu peux aussi en créer un depuis le menu d'un repas du journal.</p>}
      {meals.map((m) => (
        <SavedMealCard key={m.id} meal={m} onAddFoods={() => setAddingTo(m.id)} />
      ))}
      <button className="primary" style={{ width: '100%', marginTop: 16 }} onClick={onNew}>
        Nouveau repas enregistré
      </button>
      {addingTo && (
        <AddFoodFlow
          onAdd={(f, grams) => addItemToSavedMeal(addingTo, f, grams)}
          onClose={() => setAddingTo(null)}
        />
      )}
    </main>
  )
}
