import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Meal } from '../db/types'
import { SettingsButton } from '../app/nav'
import { ROUTES, dateParam, navigate, useHashRoute } from '../app/router'
import { addDays, nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { parseDecimal } from '../lib/parseDecimal'
import { useTargets } from '../profile/profileRepo'
import { fmtDayParts, fmtInt, fmtSigned } from './format'
import { dayItemsOf, getExpenditure, listMealsWithEntries, setExpenditure } from './journalRepo'
import { sumNutrients, sumOptional } from '../nutrition/nutrients'
import { FIBER_TARGET_G } from '../nutrition/references'
import { WaterCard } from '../water/WaterCard'
import { MealCard } from './MealCard'
import { NewMealForm } from './NewMealForm'
import { Ring } from './Ring'
import { SupplementsDayCard } from '../supplements/SupplementsDayCard'
import { listIntakes } from '../supplements/supplementsRepo'

export interface TodayExtensions {
  mealActions?: (meal: Meal) => ReactNode
  mealMenuExtra?: (meal: Meal) => ReactNode
  newMealExtra?: (ctx: { date: string; time: string; done: () => void }) => ReactNode
  /** Actions sur la journée entière, sous « + Nouveau repas ». */
  dayActions?: (ctx: { date: string; hasFood: boolean }) => ReactNode
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'} />
    </svg>
  )
}

/** « Reste » (ou « Dépassé ») et la dépense du jour, saisie sur place. */
function SummaryStats({ date, eaten, targetKcal }: { date: string; eaten: number; targetKcal: number | null }) {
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
  const left = targetKcal == null ? null : Math.round(targetKcal - eaten)
  return (
    <>
      <div className="stats">
        {left != null && (
          <div className="stat">
            <span className="stat-label">{left >= 0 ? 'Reste' : 'Dépassé'}</span>
            <span className="stat-value">{left >= 0 ? fmtInt(left) : fmtSigned(-left)}</span>
          </div>
        )}
        <div className="stat">
          <label htmlFor="expenditure" className="stat-label">
            Dépense
          </label>
          <input
            ref={inputRef}
            id="expenditure"
            className="stat-input"
            aria-label="Dépense totale du jour (kcal)"
            inputMode="numeric"
            placeholder="à saisir"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
          />
        </div>
      </div>
      {stored != null && <Balance diff={Math.round(eaten - stored)} />}
    </>
  )
}

/** Écart entre ce que tu as mangé et ta dépense : « Déficit » tant que tu n'as pas couvert ta dépense, plutôt qu'un surplus négatif. */
function Balance({ diff }: { diff: number }) {
  return <p className="surplus">{diff < 0 ? `Déficit du jour : ${fmtInt(-diff)} kcal` : `Surplus du jour : ${fmtSigned(diff)} kcal`}</p>
}

export function TodayPage({ ext = {} }: { ext?: TodayExtensions }) {
  const { params } = useHashRoute()
  const today = toLocalDateKey(new Date())
  const date = dateParam(params)
  const meals = useLiveQuery(() => listMealsWithEntries(date), [date]) ?? []
  const targets = useTargets()
  const intakes = useLiveQuery(() => listIntakes(date), [date])
  // Le total du jour : les repas plus les compléments cochés reliés à un aliment.
  const items = dayItemsOf(meals.flatMap((m) => m.entries), intakes ?? [])
  const totals = sumNutrients(items)
  const fiber = sumOptional(items, 'fiber')
  const fiberText =
    items.length > 0 && !fiber.known
      ? 'Fibres non renseignées'
      : `Fibres ${fmtInt(fiber.total)} / ${FIBER_TARGET_G} g${fiber.known && fiber.incomplete ? '*' : ''}`
  const [adding, setAdding] = useState(false)
  const defaultTime = date === today ? nowTimeHHMM(new Date()) : '12:00'
  const day = fmtDayParts(date)
  const goTo = (key: string) => navigate(key === today ? ROUTES.today : `${ROUTES.today}?d=${key}`)

  return (
    <main className="page">
      <header className="day-head">
        <div className="day-date">
          <h1>
            <span className="day-weekday">{day.weekday}</span> <span className="day-full">{day.date}</span>
          </h1>
          <input
            type="date"
            className="day-picker"
            aria-label="Choisir une date"
            value={date}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.()
              } catch {
                // Le navigateur ouvre alors son sélecteur habituel.
              }
            }}
            onChange={(e) => {
              if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) goTo(e.target.value)
            }}
          />
        </div>
        <div className="day-side">
          <SettingsButton from={date === today ? ROUTES.today : `${ROUTES.today}?d=${date}`} />
          <div className="day-buttons">
            <button className="square" aria-label="Jour précédent" onClick={() => goTo(addDays(date, -1))}>
              <Chevron dir="left" />
            </button>
            <button className="square" aria-label="Jour suivant" onClick={() => goTo(addDays(date, 1))}>
              <Chevron dir="right" />
            </button>
          </div>
        </div>
      </header>
      <div className="day-links">
        {date !== today && (
          <button className="link-button" onClick={() => goTo(today)}>
            Revenir à aujourd'hui
          </button>
        )}
        <a className="week-link" href={`#${ROUTES.week}?d=${date}`}>
          7 derniers jours ›
        </a>
      </div>
      <section className="card summary">
        {targets ? (
          <div className="rings">
            <Ring main label="Calories" short="Kcal" value={totals.kcal} target={targets.kcal} color="var(--ring-kcal)" />
            <Ring label="Protéines" short="Prot." value={totals.protein} target={targets.protein} unit=" g" color="var(--ring-protein)" />
            <Ring label="Glucides" short="Gluc." value={totals.carbs} target={targets.carbs} unit=" g" color="var(--ring-carbs)" />
            <Ring label="Lipides" short="Lip." value={totals.fat} target={targets.fat} unit=" g" color="var(--ring-fat)" />
          </div>
        ) : (
          <>
            <p className="summary-kcal">
              <strong>{fmtInt(totals.kcal)}</strong> kcal
            </p>
            <a href={`#${ROUTES.profile}`}>Définis ta cible dans Réglages → Profil et cibles</a>
          </>
        )}
        <p className="fiber-line">{fiberText}</p>
        {(totals.incomplete || (fiber.known && fiber.incomplete)) && <p className="muted small">* certaines valeurs non renseignées sont comptées 0</p>}
        <SummaryStats key={date} date={date} eaten={totals.kcal} targetKcal={targets?.kcal ?? null} />
      </section>
      <WaterCard date={date} />
      <a className="week-link detail-link" href={`#${ROUTES.dayDetail}?d=${date}`}>
        Détail du jour ›
      </a>
      {intakes && <SupplementsDayCard date={date} intakes={intakes} />}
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
      {ext.dayActions?.({ date, hasFood: meals.some((m) => m.entries.length > 0) })}
    </main>
  )
}
