import { useState, type ReactNode } from 'react'
import type { Entry, Meal } from '../db/types'
import { parseDecimal } from '../lib/parseDecimal'
import { scaleNutrients } from '../nutrition/nutrients'
import { fmtGrams, fmtInt } from './format'
import { deleteEntry, deleteMeal, entriesTotals, updateEntryGrams, updateMeal } from './journalRepo'

function EntryRow({ entry }: { entry: Entry }) {
  const [editing, setEditing] = useState(false)
  const [gramsText, setGramsText] = useState(String(entry.grams).replace('.', ','))
  const grams = parseDecimal(gramsText)
  const kcal = scaleNutrients(entry.per100, entry.grams).kcal
  if (!editing) {
    return (
      <li>
        <button className="entry" onClick={() => setEditing(true)} aria-label={`Modifier ${entry.foodName}`}>
          <span className="entry-name">{entry.foodName}</span>
          <span className="muted">{fmtGrams(entry.grams)}</span>
          <span>{fmtInt(kcal)} kcal</span>
        </button>
      </li>
    )
  }
  return (
    <li className="entry-edit">
      <span className="entry-name">{entry.foodName}</span>
      <input aria-label={`Grammes de ${entry.foodName}`} inputMode="decimal" value={gramsText} onChange={(e) => setGramsText(e.target.value)} />
      <button
        className="primary"
        disabled={grams === null}
        onClick={async () => {
          if (grams !== null) await updateEntryGrams(entry.id, grams)
          setEditing(false)
        }}
      >
        OK
      </button>
      <button className="danger" onClick={() => deleteEntry(entry.id)}>
        Supprimer
      </button>
    </li>
  )
}

export function MealCard({
  meal,
  entries,
  actions,
  menuExtra,
}: {
  meal: Meal
  entries: Entry[]
  actions?: ReactNode
  menuExtra?: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(meal.name)
  const [time, setTime] = useState(meal.time)
  const totals = entriesTotals(entries)

  const onDelete = async () => {
    if (entries.length > 0 && !window.confirm(`Supprimer « ${meal.name} » et ses aliments ?`)) return
    await deleteMeal(meal.id)
  }

  return (
    <section className="card meal">
      <header className="meal-header">
        <div className="meal-title">
          <h2>
            {meal.name} <span className="muted meal-time">{meal.time}</span>
          </h2>
          <span className="meal-totals">
            {fmtInt(totals.kcal)} kcal · {fmtInt(totals.protein)} g prot.
          </span>
        </div>
        <button className="icon" aria-label={`Options du repas ${meal.name}`} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          ⋯
        </button>
      </header>
      {menuOpen && (
        <div className="meal-menu">
          <button
            onClick={() => {
              setEditing(true)
              setMenuOpen(false)
            }}
          >
            Modifier
          </button>
          {menuExtra}
          <button className="danger" onClick={onDelete}>
            Supprimer le repas
          </button>
        </div>
      )}
      {editing && (
        <div className="row">
          <input aria-label="Nom du repas" value={name} onChange={(e) => setName(e.target.value)} />
          <input aria-label="Heure du repas" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <button
            className="primary"
            disabled={!name.trim() || !time}
            onClick={async () => {
              await updateMeal(meal.id, { name, time })
              setEditing(false)
            }}
          >
            OK
          </button>
        </div>
      )}
      {entries.length > 0 && (
        <ul className="list">
          {entries.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </ul>
      )}
      {actions && <div className="meal-actions">{actions}</div>}
    </section>
  )
}
