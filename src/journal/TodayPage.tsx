import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Meal } from '../db/types'
import { ROUTES, dateParam, navigate, useHashRoute } from '../app/router'
import { addDays, nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { parseDecimal } from '../lib/parseDecimal'
import { useTargets } from '../profile/profileRepo'
import { fmtDayLong, fmtInt, fmtSigned } from './format'
import { entriesTotals, getExpenditure, listMealsWithEntries, setExpenditure } from './journalRepo'
import { MealCard } from './MealCard'
import { NewMealForm } from './NewMealForm'

export interface TodayExtensions {
  mealActions?: (meal: Meal) => ReactNode
  mealMenuExtra?: (meal: Meal) => ReactNode
  newMealExtra?: (ctx: { date: string; time: string; done: () => void }) => ReactNode
}

function Bar({ value, target }: { value: number; target: number }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0
  return (
    <div className="bar" aria-hidden="true">
      <div className="bar-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}

function ExpenditureField({ date, eaten }: { date: string; eaten: number }) {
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
  return (
    <div>
      <label htmlFor="expenditure">Dépense totale du jour (kcal)</label>
      <input ref={inputRef} id="expenditure" inputMode="numeric" placeholder="Chiffre « Calories » de Whoop" value={text} onChange={(e) => setText(e.target.value)} onBlur={save} />
      {stored != null && <p className="surplus">Surplus du jour : {fmtSigned(eaten - stored)} kcal</p>}
    </div>
  )
}

export function TodayPage({ ext = {} }: { ext?: TodayExtensions }) {
  const { params } = useHashRoute()
  const today = toLocalDateKey(new Date())
  const date = dateParam(params)
  const meals = useLiveQuery(() => listMealsWithEntries(date), [date]) ?? []
  const targets = useTargets()
  const totals = entriesTotals(meals.flatMap((m) => m.entries))
  const [adding, setAdding] = useState(false)
  const defaultTime = date === today ? nowTimeHHMM(new Date()) : '12:00'
  const goTo = (key: string) => navigate(key === today ? ROUTES.today : `${ROUTES.today}?d=${key}`)

  return (
    <main className="page">
      <div className="day-nav">
        <button className="icon" aria-label="Jour précédent" onClick={() => goTo(addDays(date, -1))}>
          ◀
        </button>
        <h1>{fmtDayLong(date)}</h1>
        <button className="icon" aria-label="Jour suivant" onClick={() => goTo(addDays(date, 1))}>
          ▶
        </button>
        <a className="week-link" href={`#${ROUTES.week}?d=${date}`}>
          7 j
        </a>
      </div>
      <div className="day-tools">
        <input
          type="date"
          className="day-picker"
          aria-label="Choisir une date"
          value={date}
          onChange={(e) => {
            if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) goTo(e.target.value)
          }}
        />
      </div>
      {date !== today && (
        <button className="link-button" onClick={() => goTo(today)}>
          Revenir à aujourd'hui
        </button>
      )}
      <section className="card summary">
        {targets ? (
          <>
            <p className="summary-kcal">
              <strong>{fmtInt(totals.kcal)}</strong> / {fmtInt(targets.kcal)} kcal
            </p>
            <Bar value={totals.kcal} target={targets.kcal} />
            <p className="muted macros">
              P {fmtInt(totals.protein)}/{targets.protein} g · G {fmtInt(totals.carbs)}/{targets.carbs} g · L {fmtInt(totals.fat)}/{targets.fat} g
            </p>
          </>
        ) : (
          <>
            <p className="summary-kcal">
              <strong>{fmtInt(totals.kcal)}</strong> kcal
            </p>
            <a href={`#${ROUTES.profile}`}>Définis ta cible dans Réglages → Profil et cibles</a>
          </>
        )}
        {totals.incomplete && <p className="muted small">* certaines valeurs non renseignées sont comptées 0</p>}
        <ExpenditureField date={date} eaten={totals.kcal} />
      </section>
      {meals.map(({ meal, entries }) => (
        <MealCard key={meal.id} meal={meal} entries={entries} actions={ext.mealActions?.(meal)} menuExtra={ext.mealMenuExtra?.(meal)} />
      ))}
      {adding ? (
        <NewMealForm
          date={date}
          defaultTime={defaultTime}
          onDone={() => setAdding(false)}
          extra={ext.newMealExtra?.({ date, time: defaultTime, done: () => setAdding(false) })}
        />
      ) : (
        <button className="primary add-meal" onClick={() => setAdding(true)}>
          + Nouveau repas
        </button>
      )}
    </main>
  )
}
