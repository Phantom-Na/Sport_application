import { useEffect, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { RideTile } from '../cycling/RideTile'
import type { Meal } from '../db/types'
import { SettingsButton } from '../app/nav'
import { ROUTES, dateParam, navigate, useHashRoute } from '../app/router'
import { addDays, nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { useNow } from '../lib/useNow'
import { useTargets } from '../profile/profileRepo'
import { TakenTile, ToTakeTile } from '../supplements/SupplementTile'
import { listIntakes, listSupplements } from '../supplements/supplementsRepo'
import { WaterTile } from '../water/WaterTile'
import { runGains } from '../running/runs'
import { RunTile } from '../running/RunTile'
import { footballGains } from '../football/football'
import { FootballTile } from '../football/FootballTile'
import { SwimTile } from '../swimming/SwimTile'
import { swimGains } from '../swimming/swims'
import { DoneWorkoutTile, GoalReachedTile, NextWorkoutTile, RunningWorkoutTile } from '../workout/WorkoutTiles'
import { computeProgress } from '../workout/progress'
import { useProgramData } from '../workout/useProgramData'
import { CaloriesTile } from './CaloriesTile'
import { fmtDayParts } from './format'
import { createMeal, dayItemsOf, listMealsWithEntries } from './journalRepo'
import { AddHint, MealTile } from './MealTile'
import { NewMealForm } from './NewMealForm'
import { SportPicker } from './SportPicker'
import { buildTimeline, lastMealTimes, type TimelineItem } from './timeline'

export interface TodayExtensions {
  mealActions?: (meal: Meal) => ReactNode
  /** Le « + » d'une tuile de repas fermée. */
  mealQuickAdd?: (meal: Meal) => ReactNode
  mealMenuExtra?: (meal: Meal) => ReactNode
  /** `done(id)` ferme le formulaire et amène à l'écran le repas ajouté, déjà rempli : sa tuile reste fermée. */
  newMealExtra?: (ctx: { date: string; time: string; done: (created: string) => void }) => ReactNode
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

/** Une ligne du fil : l'heure, un point relié au suivant, une tuile. */
function Line({ label, dot = 'done', children }: { label: string; dot?: 'done' | 'next' | 'later'; children: ReactNode }) {
  return (
    <li className="line">
      <span className="line-time">{label}</span>
      <span className={`dot ${dot}`} aria-hidden="true" />
      <div className="line-tile">{children}</div>
    </li>
  )
}

const TODO = `À${NBSP}faire`

export function TodayPage({ ext = {} }: { ext?: TodayExtensions }) {
  const { params } = useHashRoute()
  const now = useNow()
  const today = toLocalDateKey(now)
  const date = dateParam(params)
  // Une seule lecture par jour affiché : le fil ne mélange jamais les repas d'un jour et les compléments d'un autre.
  const data = useLiveQuery(
    async () => ({
      date,
      meals: await listMealsWithEntries(date),
      intakes: await listIntakes(date),
      supplements: await listSupplements(),
      lastTimes: await lastMealTimes(date),
    }),
    [date],
  )
  const program = useProgramData()
  const targets = useTargets()
  const [adding, setAdding] = useState(false)
  // Repas ouverts, et le dernier créé, à amener à l'écran (`openedAt` : sa tuile s'est ouverte d'elle-même).
  const [openMeals, setOpenMeals] = useState<ReadonlySet<string>>(new Set())
  const [created, setCreated] = useState<{ id: string; openedAt?: number }>()
  // Revenir plus tard sur ce jour ne fait pas défiler la page jusqu'à lui.
  useEffect(() => setCreated(undefined), [date])
  // Le second toucher d'un double toucher sur « + Ajouter » ne crée pas un second repas…
  const [, runCreate] = useInFlight(TAP_GUARD_MS)
  const toggleMeal = (id: string) => {
    // … et ne referme pas la tuile qui vient de s'ouvrir sous le doigt.
    if (created?.id === id && created.openedAt !== undefined && performance.now() - created.openedAt < TAP_GUARD_MS) return
    const next = new Set(openMeals)
    if (!next.delete(id)) next.add(id)
    setOpenMeals(next)
  }
  const showCreated = (id: string) => {
    setOpenMeals((ids) => new Set(ids).add(id))
    setCreated({ id, openedAt: performance.now() })
  }
  const defaultTime = date === today ? nowTimeHHMM(now) : '12:00'
  const day = fmtDayParts(date, now)
  const goTo = (key: string) => navigate(key === today ? ROUTES.today : `${ROUTES.today}?d=${key}`)
  const here = date === today ? ROUTES.today : `${ROUTES.today}?d=${date}`
  const noteHref = (form: string) => `#${form}?${date === today ? '' : `d=${date}&`}retour=${encodeURIComponent(here)}`

  const items = data && program ? buildTimeline({ ...data, now, program, runs: program.runs, rides: program.rides, swims: program.swims, football: program.football }) : []
  const gains = program && items.some((i) => i.kind === 'done-workout') ? computeProgress(program.workouts).gains : undefined
  const runXp = program && items.some((i) => i.kind === 'run') ? runGains(program.runs) : undefined
  const swimXp = program && items.some((i) => i.kind === 'swim') ? swimGains(program.swims) : undefined
  const footballXp = program && items.some((i) => i.kind === 'football') ? footballGains(program.football) : undefined

  const line = (item: TimelineItem, day: string): ReactNode => {
    switch (item.kind) {
      case 'meal':
        return (
          <Line key={item.key} label={item.time} dot={item.entries.length > 0 ? 'done' : 'later'}>
            <MealTile
              meal={item.meal}
              entries={item.entries}
              open={openMeals.has(item.meal.id)}
              onToggle={() => toggleMeal(item.meal.id)}
              reveal={created?.id === item.meal.id}
              quickAdd={ext.mealQuickAdd?.(item.meal)}
              actions={ext.mealActions?.(item.meal)}
              menuExtra={ext.mealMenuExtra?.(item.meal)}
            />
          </Line>
        )
      case 'proposal':
        return (
          <Line key={item.key} label={item.time} dot="later">
            <section className="tile meal to-fill">
              <div className="tile-head">
                <h2>
                  <button
                    className="tile-toggle"
                    aria-label={`Ajouter au repas ${item.name}`}
                    onClick={() => runCreate(async () => showCreated(await createMeal(day, item.name, item.time)))}
                  >
                    {item.name}
                  </button>
                </h2>
                <AddHint />
              </div>
            </section>
          </Line>
        )
      case 'taken':
        return (
          <Line key={item.key} label={item.time ?? 'Fait'}>
            <TakenTile date={day} intakes={item.intakes} />
          </Line>
        )
      case 'to-take':
        return (
          <Line key={item.key} label={TODO} dot="later">
            <ToTakeTile date={day} supplements={item.supplements} taken={data!.intakes.length} />
          </Line>
        )
      case 'done-workout':
        return (
          <Line key={item.key} label={item.time}>
            <DoneWorkoutTile workout={item.workout} gain={gains?.get(item.workout.id)} from={here} />
          </Line>
        )
      case 'run':
        return (
          <Line key={item.key} label={item.time}>
            <RunTile run={item.run} gain={runXp?.get(item.run.id)} from={here} />
          </Line>
        )
      case 'ride':
        return (
          <Line key={item.key} label={item.time}>
            <RideTile ride={item.ride} from={here} />
          </Line>
        )
      case 'swim':
        return (
          <Line key={item.key} label={item.time}>
            <SwimTile swim={item.swim} gain={swimXp?.get(item.swim.id)} from={here} />
          </Line>
        )
      case 'football':
        return (
          <Line key={item.key} label={item.time}>
            <FootballTile football={item.football} gain={footballXp?.get(item.football.id)} from={here} />
          </Line>
        )
      case 'running':
        return (
          <Line key={item.key} label={item.time ?? TODO} dot="next">
            <RunningWorkoutTile workout={item.workout} />
          </Line>
        )
      case 'next-workout':
        return (
          <Line key={item.key} label={TODO} dot="next">
            <NextWorkoutTile session={item.session} />
          </Line>
        )
      case 'goal-reached':
        return (
          <Line key={item.key} label="Fait">
            <GoalReachedTile />
          </Line>
        )
    }
  }

  return (
    <main className="page">
      <header className="day-head">
        <div className="day-date">
          <h1>
            <span className="day-weekday">{day.weekday[0].toUpperCase() + day.weekday.slice(1)}</span> <span className="day-full">{day.date}</span>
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
        <div className="day-buttons">
          <button aria-label="Jour précédent" onClick={() => goTo(addDays(date, -1))}>
            <Chevron dir="left" />
          </button>
          <button aria-label="Jour suivant" onClick={() => goTo(addDays(date, 1))}>
            <Chevron dir="right" />
          </button>
        </div>
        <SettingsButton from={here} />
      </header>
      {date !== today && (
        <button className="link-button" onClick={() => goTo(today)}>
          Revenir à aujourd'hui
        </button>
      )}
      {data && program && (
        <>
          <CaloriesTile key={data.date} date={data.date} items={dayItemsOf(data.meals.flatMap((m) => m.entries), data.intakes)} targets={targets} />
          <ol className="timeline" aria-label="Ta journée">
            {items.map((i) => line(i, data.date))}
            <Line label="Eau" dot="later">
              <WaterTile key={data.date} date={data.date} />
            </Line>
          </ol>
        </>
      )}
      {adding ? (
        <NewMealForm
          date={date}
          defaultTime={defaultTime}
          onDone={(id) => {
            setAdding(false)
            if (id) showCreated(id)
          }}
          extra={ext.newMealExtra?.({
            date,
            time: defaultTime,
            done: (id) => {
              setAdding(false)
              setCreated({ id })
            },
          })}
        />
      ) : (
        <>
          <div className="add-row">
            <button className="primary" onClick={() => setAdding(true)}>
              + Nouveau repas
            </button>
          </div>
          {date <= today && <SportPicker key={date} noteHref={noteHref} />}
        </>
      )}
      {ext.dayActions?.({ date, hasFood: data?.meals.some((m) => m.entries.length > 0) ?? false })}
    </main>
  )
}
