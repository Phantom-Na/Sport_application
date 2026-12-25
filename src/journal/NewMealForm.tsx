import { useState, type ReactNode } from 'react'
import { useInFlight } from '../lib/useInFlight'
import { MEAL_NAME_SUGGESTIONS, createMeal } from './journalRepo'

export function NewMealForm({
  date,
  defaultTime,
  onDone,
  extra,
}: {
  date: string
  defaultTime: string
  /** Fermé ; `created` : le repas créé, encore vide. */
  onDone: (created?: string) => void
  extra?: ReactNode
}) {
  const [name, setName] = useState('')
  const [time, setTime] = useState(defaultTime)

  const [busy, run] = useInFlight()

  const create = (mealName: string) =>
    run(async () => {
      if (!mealName.trim()) return
      onDone(await createMeal(date, mealName, time || defaultTime))
    })

  return (
    <div className="card new-meal">
      <div className="chips">
        {MEAL_NAME_SUGGESTIONS.map((s) => (
          <button key={s} className="chip" disabled={busy} onClick={() => create(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="row">
        <div style={{ flex: 2 }}>
          <label htmlFor="new-meal-name">Nom du repas</label>
          <input id="new-meal-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="new-meal-time">Heure</label>
          <input id="new-meal-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button onClick={() => onDone()}>Annuler</button>
        <button className="primary" disabled={!name.trim() || busy} onClick={() => create(name)}>
          Créer le repas
        </button>
      </div>
      {extra}
    </div>
  )
}
