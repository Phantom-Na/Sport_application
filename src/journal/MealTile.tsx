import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Entry, Meal } from '../db/types'
import { parseDecimal } from '../lib/parseDecimal'
import { NBSP } from '../lib/text'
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

const MACROS = [
  { key: 'protein', short: 'P', label: 'Protéines', className: 'macro prot' },
  { key: 'carbs', short: 'G', label: 'Glucides', className: 'macro carbs' },
  { key: 'fat', short: 'L', label: 'Lipides', className: 'macro fat' },
] as const

/** « + Ajouter » des repas encore vides : ce que montre la tuile en pointillés. */
export const AddHint = () => (
  <span className="add-hint" aria-hidden="true">
    + Ajouter
  </span>
)

/** Un repas du fil. Fermée : calories, macros et « + ». Ouverte : ses aliments et ses options. Vide : en pointillés. */
export function MealTile({
  meal,
  entries,
  open,
  onToggle,
  reveal = false,
  quickAdd,
  actions,
  menuExtra,
}: {
  meal: Meal
  entries: Entry[]
  open: boolean
  onToggle: () => void
  /** Vient d'être créé : la page l'amène à l'écran. */
  reveal?: boolean
  quickAdd?: ReactNode
  actions?: ReactNode
  menuExtra?: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(meal.name)
  const [time, setTime] = useState(meal.time)
  const ref = useRef<HTMLElement>(null)
  const totals = entriesTotals(entries)
  const empty = entries.length === 0

  useEffect(() => {
    if (reveal) ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [reveal])

  const onDelete = async () => {
    if (!empty && !window.confirm(`Supprimer « ${meal.name} » et ses aliments ?`)) return
    await deleteMeal(meal.id)
  }
  const options = (
    <button className="tile-side" aria-label={`Options du repas ${meal.name}`} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
      <span aria-hidden="true">⋯</span>
    </button>
  )

  return (
    <section className={empty ? 'tile meal to-fill' : 'tile meal'} ref={ref}>
      <div className="tile-top">
        <div className="tile-head">
          <h2>
            <button className="tile-toggle" aria-label={empty && !open ? `Ajouter au repas ${meal.name}` : undefined} aria-expanded={open} onClick={onToggle}>
              {meal.name}
            </button>
          </h2>
          {!empty ? <span className="meal-kcal">{`${fmtInt(totals.kcal)} kcal`}</span> : open ? options : <AddHint />}
        </div>
        {!empty && (
          <div className="meal-macros">
            <div className="macro-chips">
              {MACROS.map((m) => (
                <span key={m.key} className={m.className} role="img" aria-label={`${m.label} ${fmtInt(totals[m.key])} g`}>
                  {`${m.short} ${fmtInt(totals[m.key])}${NBSP}g`}
                </span>
              ))}
            </div>
            {open ? options : quickAdd}
          </div>
        )}
      </div>
      {open && (
        <div className="tile-body">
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
            <div className="row meal-edit">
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
          {!empty && (
            <ul className="list">
              {entries.map((e) => (
                <EntryRow key={e.id} entry={e} />
              ))}
            </ul>
          )}
          {actions && <div className="meal-actions">{actions}</div>}
        </div>
      )}
    </section>
  )
}
