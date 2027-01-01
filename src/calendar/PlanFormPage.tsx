import { useEffect, useState } from 'react'
import { BackLink } from '../app/nav'
import { ROUTES, dateParam, replaceWith } from '../app/router'
import { db } from '../db/db'
import type { Plan } from '../db/types'
import { dayName } from '../duel/format'
import { toLocalDateKey } from '../lib/dates'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { useNow } from '../lib/useNow'
import { Choice, GroupLabel } from '../running/OutingShell'
import { formatMinutes } from '../workout/format'
import { minutesOf, occursOn } from './calendar'
import { SPORTS, calendarRoute, clock, viewOf } from './format'
import { addPlan, changePlan, removePlan, type PlanInput, type Scope } from './plansRepo'

/** De quart d'heure en quart d'heure jusqu'à 3 h, puis toutes les demi-heures jusqu'à 8 h. */
const DURATIONS = [...Array.from({ length: 12 }, (_, i) => (i + 1) * 15), ...Array.from({ length: 10 }, (_, i) => 210 + i * 30)]

/** Prévoir un entraînement, ou changer celui (`?id=`) prévu ce jour-là (`?d=`). */
export function PlanFormPage({ params }: { params: URLSearchParams }) {
  const id = params.get('id')
  // Lu une seule fois : enregistrer ou supprimer le retire, et la page dirait « introuvable » avant de partir.
  const [old, setOld] = useState<Plan | null | undefined>(id ? undefined : null)
  useEffect(() => {
    if (id) void db.plans.get(id).then((plan) => setOld(plan ?? null))
  }, [id])
  if (old === undefined) return <main className="page" aria-busy="true" />
  if (id && !(old && occursOn(old, dateParam(params))))
    return (
      <main className="page">
        <p className="card">Entraînement introuvable.</p>
        <a className="button-link primary" href={`#${ROUTES.calendar}`}>Calendrier</a>
      </main>
    )
  return <PlanForm old={old} params={params} />
}

function PlanForm({ old, params }: { old: Plan | null; params: URLSearchParams }) {
  const today = toLocalDateKey(useNow())
  const from = dateParam(params)
  const view = viewOf(params)
  const [sport, setSport] = useState(old?.sport)
  const [date, setDate] = useState(old || from > today ? from : today)
  const [time, setTime] = useState(old?.time ?? '18:00')
  const [minutes, setMinutes] = useState(old?.minutes ?? 60)
  const [weekly, setWeekly] = useState(!!old?.weekly)
  const [scope, setScope] = useState<Scope>('day')
  const [busy, runSave] = useInFlight(TAP_GUARD_MS)
  const alone = !!old?.weekly && scope === 'day'

  // Un entraînement pas fait garde son jour ; répété depuis ce jour-là, il en laisserait d'autres pas faits derrière lui.
  const stays = !!old && (!!old.weekly || !weekly)
  const past = !!date && date < today && !(stays && date === from)
  const input: PlanInput | null = sport && date && time && !past ? { sport, date, time, minutes, ...(weekly && !alone ? { weekly } : {}) } : null
  const save = () =>
    runSave(async () => {
      if (!input) return
      await (old ? changePlan(old.id, from, scope, input) : addPlan(input))
      replaceWith(calendarRoute(view, input.date, today))
    })
  const drop = () =>
    runSave(async () => {
      const on = dayName(from, today)
      const all = old?.weekly && scope === 'after'
      if (!old || !window.confirm(all ? `Supprimer l’entraînement de chaque semaine, à partir du ${on} ?` : `Supprimer l’entraînement prévu le ${on} ?`)) return
      await removePlan(old.id, from, scope)
      replaceWith(calendarRoute(view, from, today))
    })
  return (
    <main className={`page ${sport ? SPORTS[sport].theme : ''}`.trim()}>
      <BackLink to={calendarRoute(view, from, today)} />
      <h1>{old ? 'Modifier' : 'Prévoir'}</h1>
      {old?.weekly && <Choice name="Changer" options={[['day', 'Ce jour-là'], ['after', 'Et les suivants']]} value={scope} onPick={setScope} />}
      <GroupLabel>Sport</GroupLabel>
      <div className="plan-sports" role="group" aria-label="Sport">
        {(Object.keys(SPORTS) as Plan['sport'][]).map((key) => {
          const { name, short, theme, Icon } = SPORTS[key]
          return (
            <button key={key} type="button" className={theme} aria-label={name} aria-pressed={key === sport} onClick={() => setSport(key)}>
              <Icon size={26} />
              {short}
            </button>
          )
        })}
      </div>
      <div className="card plan-fields">
        <label>Jour<input type="date" min={stays && from < today ? from : today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>Début<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <label>
          Durée
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {DURATIONS.map((m) => <option key={m} value={m}>{formatMinutes(m)}</option>)}
          </select>
        </label>
        {!alone && (
          <label>
            <span>
              Chaque {date ? dayName(date, today).split(' ')[0] : 'semaine'} <small>Se répète toutes les semaines</small>
            </span>
            <input type="checkbox" role="switch" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} />
          </label>
        )}
      </div>
      {past && <p className="field-error" role="alert">Choisis un jour à partir d’aujourd’hui.</p>}
      <button type="button" className="primary wide" disabled={!input || busy} onClick={save}>
        {!sport ? 'Choisis un sport' : !date ? 'Choisis un jour' : !time ? 'Choisis l’heure du début' : old ? 'Enregistrer' : `Prévoir jusqu’à ${clock(minutesOf(time) + minutes)}`}
      </button>
      {old && (
        <button type="button" className="danger wide" disabled={busy} onClick={drop}>
          {!old.weekly ? 'Supprimer' : scope === 'day' ? 'Supprimer ce jour-là' : 'Supprimer ce jour-là et les suivants'}
        </button>
      )}
    </main>
  )
}
