import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Nutrients, Targets } from '../db/types'
import { ROUTES } from '../app/router'
import { parseDecimal } from '../lib/parseDecimal'
import { sumNutrients, sumOptional } from '../nutrition/nutrients'
import { FIBER_TARGET_G } from '../nutrition/references'
import { fmtInt, fmtSigned, percentOf } from './format'
import { getExpenditure, setExpenditure } from './journalRepo'

function Bar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const pct = percentOf(value, target)
  return (
    <span className="goal-bar" role="img" aria-label={`${label} : ${pct} %`} style={{ '--fill': color } as CSSProperties}>
      <i style={{ width: `${Math.min(100, pct)}%` }} />
    </span>
  )
}

/** La dépense du jour, saisie sur place, et l'écart avec ce qui a été mangé. */
function Expenditure({ date, eaten }: { date: string; eaten: number }) {
  const stored = useLiveQuery(() => getExpenditure(date), [date])
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    // Ne pas écraser ce que l'utilisateur est en train de taper.
    if (document.activeElement === inputRef.current) return
    setText(stored == null ? '' : String(stored))
  }, [stored])
  const save = async () => {
    if (text.trim() === '') return setExpenditure(date, null)
    const v = parseDecimal(text, { allowZero: true })
    if (v === null) return setText(stored == null ? '' : String(stored))
    await setExpenditure(date, Math.round(v))
  }
  const diff = stored == null ? null : Math.round(eaten - stored)
  return (
    <>
      <div className="day-line">
        <label htmlFor="expenditure">Dépense du jour</label>
        <span className="expenditure">
          <input
            ref={inputRef}
            id="expenditure"
            aria-label="Dépense totale du jour (kcal)"
            inputMode="numeric"
            placeholder="à saisir"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
          />
          kcal
        </span>
      </div>
      {/* « Déficit » tant que tu n'as pas couvert ta dépense, plutôt qu'un surplus négatif. */}
      {diff !== null && <p className="day-line balance">{diff < 0 ? `Déficit du jour : ${fmtInt(-diff)} kcal` : `Surplus du jour : ${fmtSigned(diff)} kcal`}</p>}
    </>
  )
}

/** Tuile du haut : ce qu'il reste à manger. Touchée, elle montre les fibres, la dépense, le bilan et les liens du jour. */
export function CaloriesTile({ date, items, targets }: { date: string; items: Nutrients[]; targets: Targets | null }) {
  const [open, setOpen] = useState(false)
  const totals = sumNutrients(items)
  const fiber = sumOptional(items, 'fiber')
  const fiberIncomplete = fiber.known && fiber.incomplete
  const incomplete = totals.incomplete || fiberIncomplete
  const left = targets ? Math.round(targets.kcal - totals.kcal) : 0
  const macros = targets
    ? [
        { short: 'Prot.', label: 'Protéines', value: totals.protein, target: targets.protein, color: 'var(--prot-bar)' },
        { short: 'Gluc.', label: 'Glucides', value: totals.carbs, target: targets.carbs, color: 'var(--carbs-bar)' },
        { short: 'Lip.', label: 'Lipides', value: totals.fat, target: targets.fat, color: 'var(--fat-bar)' },
      ]
    : []
  return (
    <section className="tile calories">
      <button className="calories-toggle" aria-label="Détails de la journée" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {targets ? (
        <>
          <p className="calories-head">
            <span className="calories-left">
              <strong>{fmtInt(Math.abs(left))}</strong> <span>{left >= 0 ? 'kcal restantes' : 'kcal en trop'}</span>
            </span>
            <span className="calories-eaten">
              <span>{`${fmtInt(totals.kcal)} / ${fmtInt(targets.kcal)}`}</span>
              {incomplete && '*'}
            </span>
          </p>
          <Bar label="Calories" value={totals.kcal} target={targets.kcal} color="var(--bar)" />
          <div className="macros">
            {macros.map((m) => (
              <div key={m.short}>
                <span className="macro-head">
                  <b>{m.short}</b>
                  <span>{`${fmtInt(m.value)}/${fmtInt(m.target)} g`}</span>
                </span>
                <Bar label={m.label} value={m.value} target={m.target} color={m.color} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="calories-head">
            <span className="calories-left">
              <strong>{fmtInt(totals.kcal)}</strong> <span>{`kcal${incomplete ? '*' : ''}`}</span>
            </span>
          </p>
          <a className="targets-link" href={`#${ROUTES.profile}`}>
            Définis ta cible dans Réglages → Profil et cibles
          </a>
        </>
      )}
      {open && (
        <div className="tile-body day-body">
          <p className="day-line fiber-line">
            {items.length > 0 && !fiber.known ? 'Fibres non renseignées' : `Fibres ${fmtInt(fiber.total)} / ${FIBER_TARGET_G} g${fiberIncomplete ? '*' : ''}`}
          </p>
          <Expenditure date={date} eaten={totals.kcal} />
          {incomplete && <p className="muted small">* certaines valeurs non renseignées sont comptées 0</p>}
          <div className="day-links">
            <a href={`#${ROUTES.dayDetail}?d=${date}`}>Détail du jour ›</a>
            <a href={`#${ROUTES.week}?d=${date}`}>7 derniers jours ›</a>
          </div>
        </div>
      )}
    </section>
  )
}
