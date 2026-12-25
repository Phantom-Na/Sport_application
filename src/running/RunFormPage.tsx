import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, safeReturn } from '../app/nav'
import { ROUTES, replaceWith } from '../app/router'
import { db } from '../db/db'
import type { Run, RunFeeling } from '../db/types'
import { nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { parseDecimal } from '../lib/parseDecimal'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { formatKm, formatPace, kmNumber } from './format'
import { runProblem } from './runs'
import { addRun, deleteRun, updateRun, type RunInput } from './runsRepo'

export const FEELINGS: { value: RunFeeling; label: string }[] = [
  { value: 'facile', label: 'Facile' },
  { value: 'normal', label: 'Normal' },
  { value: 'dur', label: 'Dur' },
]

/** Kilomètres tapés → mètres, à 10 m près comme à l'affichage. */
function metersOf(text: string): number | null {
  const km = parseDecimal(text)
  return km === null ? null : Math.round(km * 100) * 10 || null
}

/** Heures, minutes et secondes tapées → secondes ; une case vide vaut 0. */
function secondsOf(parts: Duration): number | null {
  const [h, m, s] = parts.map((p) => (/^\d{0,3}$/.test(p.trim()) ? Number(p) : NaN))
  return h * 3600 + m * 60 + s || null
}

type Duration = [string, string, string]
const DURATION = [
  { name: 'Heures', unit: 'h' },
  { name: 'Minutes', unit: 'min' },
  { name: 'Secondes', unit: 's' },
]
const durationOf = (seconds: number): Duration => [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map(String) as Duration

export function RunFormPage({ params }: { params: URLSearchParams }) {
  const id = params.get('id')
  const back = safeReturn(params.get('retour'), ROUTES.running)
  const existing = useLiveQuery(async () => (id ? ((await db.runs.get(id)) ?? null) : null), [id])
  if (!id) return <RunForm back={back} day={params.get('d')} />
  if (existing === undefined) return <main className="page run-theme" aria-busy="true" />
  if (existing === null) return <UnknownRun />
  return <RunForm run={existing} back={back} />
}

function UnknownRun() {
  return (
    <main className="page run-theme">
      <p className="card">Course introuvable.</p>
      <a className="button-link primary" href={`#${ROUTES.running}`}>Course à pied</a>
    </main>
  )
}

/** `run` : la course à corriger ; `day` : le jour du Journal d'où l'on vient. */
function RunForm({ run, back, day = null }: { run?: Run; back: string; day?: string | null }) {
  const [km, setKm] = useState(run ? kmNumber(run.meters) : '')
  const [duration, setDuration] = useState<Duration>(run ? durationOf(run.seconds) : ['', '', ''])
  const [feeling, setFeeling] = useState<RunFeeling | undefined>(run?.feeling)
  const [pickedDate, setDate] = useState<string | undefined>(run?.date)
  const [pickedTime, setTime] = useState<string | undefined>(run?.time)
  // L'heure du départ proposé part de là. Elle ne suit pas l'horloge : un formulaire repris le lendemain enregistrerait
  // un autre jour que celui qu'il montre.
  const [asOf, setAsOf] = useState(() => new Date())
  const [typing, setTyping] = useState(false)
  const [busy, runSave] = useInFlight(TAP_GUARD_MS)

  const now = new Date()
  const today = toLocalDateKey(now)
  const meters = metersOf(km)
  const seconds = secondsOf(duration)
  // Tant qu'on n'y a pas touché, le départ est l'heure de la saisie moins la durée : la veille si la course passe minuit.
  const started = new Date(asOf.getTime() - (seconds ?? 0) * 1000)
  const date = pickedDate ?? (day && day !== toLocalDateKey(asOf) ? day : toLocalDateKey(started))
  const time = pickedTime ?? (date === toLocalDateKey(started) ? nowTimeHHMM(started) : '12:00')

  const input: RunInput | null = meters && seconds && date && time ? { date, time, meters, seconds, ...(feeling ? { feeling } : {}) } : null
  const problem = input && runProblem(input, now)
  const focus = { onFocus: () => setTyping(true), onBlur: () => setTyping(false) }

  const done = (id: string, fresh: boolean) => replaceWith(`${ROUTES.runDone}?id=${id}${fresh ? '&nouveau=1' : ''}&retour=${encodeURIComponent(back)}`)
  const save = () =>
    runSave(async () => {
      if (!input || problem) return
      if (run) await updateRun(run.id, input)
      done(run?.id ?? (await addRun(input)), !run)
    })
  const remove = async () => {
    if (!run) return
    const on = new Date(`${run.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    if (!window.confirm(`Supprimer la course de ${formatKm(run.meters)} du ${on} ?`)) return
    await deleteRun(run.id)
    replaceWith(back)
  }

  return (
    <main className="page run-theme">
      <BackLink to={run ? `${ROUTES.runDone}?id=${run.id}&retour=${encodeURIComponent(back)}` : back} />
      <h1>{run ? 'Modifier la course' : 'Noter une course'}</h1>
      <p className="group-label" aria-hidden="true">Distance</p>
      <div className="unit-field">
        <input aria-label="Distance en kilomètres" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} {...focus} />
        <span aria-hidden="true">km</span>
      </div>
      <p className="group-label" aria-hidden="true">Durée</p>
      <div className="duration" role="group" aria-label="Durée">
        {DURATION.map(({ name, unit }, i) => (
          <div className="unit-field" key={unit}>
            <input
              aria-label={name}
              inputMode="numeric"
              placeholder="0"
              value={duration[i]}
              onChange={(e) => {
                setDuration(duration.map((v, j) => (j === i ? e.target.value : v)) as Duration)
                setAsOf(new Date())
              }}
              {...focus}
            />
            <span aria-hidden="true">{unit}</span>
          </div>
        ))}
      </div>
      <p className="pace" role="status" aria-label="Ton allure">
        <span>Ton allure</span>
        <strong>{meters && seconds ? formatPace({ meters, seconds }) : '—'}</strong>
      </p>
      {/* Pendant la frappe, « 4 » n'est que le début de « 43 » : on ne corrige pas trop tôt. */}
      {problem && !typing && <p className="field-error" role="alert">{problem}</p>}
      <p className="group-label" aria-hidden="true">Ressenti (facultatif)</p>
      <div className="feelings" role="group" aria-label="Ressenti">
        {FEELINGS.map(({ value, label }) => (
          <button type="button" key={value} aria-pressed={feeling === value} onClick={() => setFeeling(feeling === value ? undefined : value)}>
            {label}
          </button>
        ))}
      </div>
      <div className="row">
        <div>
          <label htmlFor="run-date">Date</label>
          <input id="run-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="run-time">Départ</label>
          <input id="run-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <button type="button" className="primary wide" disabled={!input || !!problem || busy} onClick={save}>
        Enregistrer
      </button>
      {run && (
        <button type="button" className="danger wide" onClick={remove}>
          Supprimer cette course
        </button>
      )}
    </main>
  )
}
