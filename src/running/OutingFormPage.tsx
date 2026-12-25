import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, safeReturn } from '../app/nav'
import { replaceWith } from '../app/router'
import type { Ride, RunFeeling, Swim } from '../db/types'
import { nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { parseDecimal } from '../lib/parseDecimal'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { formatMeters } from '../workout/format'
import { formatKm, kmNumber } from './format'
import type { Effort } from './runs'
import type { OutingInput } from './runsRepo'

/** Une sortie, avec tout ce qu'un sport peut y ajouter. */
type Outing = Ride & Swim
type Input = OutingInput<Outing>

/** Comment une distance se tape, se relit et s'écrit. */
interface DistanceUnit {
  name: string
  unit: string
  example: string
  keyboard: 'decimal' | 'numeric'
  read: (text: string) => number | null
  write: (meters: number) => string
  format: (meters: number) => string
}

/** Ce qui change d'un sport à l'autre dans le formulaire. */
export interface OutingKind {
  theme: 'run-theme' | 'bike-theme' | 'swim-theme'
  routes: { home: string; done: string }
  /** Nom de la page du sport, où ramène une sortie introuvable. */
  home: string
  words: { add: string; edit: string; remove: string; confirm: string; unknown: string }
  speed: { label: string; of: (e: Effort) => string }
  /** On y note des mètres grimpés. */
  climbs?: true
  /** On y choisit la piscine, ou la mer et les lacs. */
  places?: true
  distance: DistanceUnit
  find: (id: string) => Promise<Outing | undefined>
  problem: (input: Input, now: Date) => string | null
  add: (input: Input) => Promise<string>
  update: (id: string, input: Input) => Promise<void>
  remove: (id: string) => Promise<void>
}

const FEELINGS: { value: RunFeeling; label: string }[] = [
  { value: 'facile', label: 'Facile' },
  { value: 'normal', label: 'Normal' },
  { value: 'dur', label: 'Dur' },
]

/** Kilomètres tapés → mètres, à 10 m près comme à l'affichage. */
function metersOf(text: string): number | null {
  const km = parseDecimal(text)
  return km === null ? null : Math.round(km * 100) * 10 || null
}

/** Mètres tapés ou collés (« 1 200 », « 1.200 ») ; une case vide vaut 0, `null` si elle ne se lit pas. */
function wholeMeters(text: string): number | null {
  const digits = text.replace(/\s/g, '').replace(/^(\d{1,3})[.,](\d{3})$/, '$1$2')
  const meters = digits === '' ? 0 : parseDecimal(digits, { allowZero: true })
  return meters === null ? null : Math.round(meters)
}

export const IN_KM: DistanceUnit = { name: 'kilomètres', unit: 'km', example: '8,5', keyboard: 'decimal', read: metersOf, write: kmNumber, format: formatKm }
export const IN_METERS: DistanceUnit = { name: 'mètres', unit: 'm', example: `1${NBSP}800`, keyboard: 'numeric', read: (text) => wholeMeters(text) || null, write: String, format: formatMeters }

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

/** Noter une sortie après coup, ou en corriger une (`?id=`). */
export function OutingFormPage({ kind, params }: { kind: OutingKind; params: URLSearchParams }) {
  const id = params.get('id')
  const back = safeReturn(params.get('retour'), kind.routes.home)
  const existing = useLiveQuery(async () => (id ? ((await kind.find(id)) ?? null) : null), [id])
  if (!id) return <OutingForm kind={kind} back={back} day={params.get('d')} />
  if (existing === undefined) return <main className={`page ${kind.theme}`} aria-busy="true" />
  if (existing === null)
    return (
      <main className={`page ${kind.theme}`}>
        <p className="card">{kind.words.unknown}</p>
        <a className="button-link primary" href={`#${kind.routes.home}`}>{kind.home}</a>
      </main>
    )
  return <OutingForm kind={kind} old={existing} back={back} />
}

/** `old` : la sortie à corriger ; `day` : le jour du Journal d'où l'on vient. */
function OutingForm({ kind, old, back, day = null }: { kind: OutingKind; old?: Outing; back: string; day?: string | null }) {
  const { routes, words, speed, distance } = kind
  const [length, setLength] = useState(old ? distance.write(old.meters) : '')
  const [duration, setDuration] = useState<Duration>(old ? durationOf(old.seconds) : ['', '', ''])
  const [climbText, setClimb] = useState(old?.climb ? String(old.climb) : '')
  const [openWater, setOpenWater] = useState(old?.openWater ?? false)
  const [feeling, setFeeling] = useState<RunFeeling | undefined>(old?.feeling)
  const [pickedDate, setDate] = useState<string | undefined>(old?.date)
  const [pickedTime, setTime] = useState<string | undefined>(old?.time)
  // L'heure du départ proposé part de là. Elle ne suit pas l'horloge : un formulaire repris le lendemain enregistrerait
  // un autre jour que celui qu'il montre.
  const [asOf, setAsOf] = useState(() => new Date())
  const [typing, setTyping] = useState(false)
  const [busy, runSave] = useInFlight(TAP_GUARD_MS)

  const now = new Date()
  const today = toLocalDateKey(now)
  const meters = distance.read(length)
  const seconds = secondsOf(duration)
  const climb = wholeMeters(climbText)
  // Tant qu'on n'y a pas touché, le départ est l'heure de la saisie moins la durée : la veille si la sortie passe minuit.
  const started = new Date(asOf.getTime() - (seconds ?? 0) * 1000)
  const date = pickedDate ?? (day && day !== toLocalDateKey(asOf) ? day : toLocalDateKey(started))
  const time = pickedTime ?? (date === toLocalDateKey(started) ? nowTimeHHMM(started) : '12:00')

  const input: Input | null =
    meters && seconds && climb !== null && date && time
      ? { date, time, meters, seconds, ...(climb ? { climb } : {}), ...(openWater ? { openWater } : {}), ...(feeling ? { feeling } : {}) }
      : null
  const unreadable =
    length.trim() && !meters ? `Écris la distance en ${distance.name}, par exemple${NBSP}${distance.example}.`
    : climb === null ? `Écris le dénivelé en mètres, par exemple${NBSP}520.`
    : null
  const problem = unreadable ?? (input && kind.problem(input, now))
  const focus = { onFocus: () => setTyping(true), onBlur: () => setTyping(false) }

  const done = (id: string, fresh: boolean) => replaceWith(`${routes.done}?id=${id}${fresh ? '&nouveau=1' : ''}&retour=${encodeURIComponent(back)}`)
  const save = () =>
    runSave(async () => {
      if (!input || problem) return
      if (old) await kind.update(old.id, input)
      done(old?.id ?? (await kind.add(input)), !old)
    })
  const remove = async () => {
    if (!old) return
    const on = new Date(`${old.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    if (!window.confirm(`${words.confirm} ${distance.format(old.meters)} du ${on} ?`)) return
    await kind.remove(old.id)
    replaceWith(back)
  }

  return (
    <main className={`page ${kind.theme}`}>
      <BackLink to={old ? `${routes.done}?id=${old.id}&retour=${encodeURIComponent(back)}` : back} />
      <h1>{old ? words.edit : words.add}</h1>
      <p className="group-label" aria-hidden="true">Distance</p>
      <div className="unit-field">
        <input aria-label={`Distance en ${distance.name}`} inputMode={distance.keyboard} value={length} onChange={(e) => setLength(e.target.value)} {...focus} />
        <span aria-hidden="true">{distance.unit}</span>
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
      {kind.climbs && (
        <>
          <p className="group-label" aria-hidden="true">Dénivelé positif (facultatif)</p>
          <div className="unit-field">
            <input aria-label="Dénivelé positif en mètres" inputMode="numeric" value={climbText} onChange={(e) => setClimb(e.target.value)} {...focus} />
            <span aria-hidden="true">m</span>
          </div>
        </>
      )}
      <p className="pace" role="status" aria-label={speed.label}>
        <span>{speed.label}</span>
        <strong>{meters && seconds ? speed.of({ meters, seconds }) : '—'}</strong>
      </p>
      {/* Pendant la frappe, « 4 » n'est que le début de « 43 » : on ne corrige pas trop tôt. */}
      {problem && !typing && <p className="field-error" role="alert">{problem}</p>}
      {kind.places && (
        <>
          <p className="group-label" aria-hidden="true">Lieu</p>
          <div className="feelings two" role="group" aria-label="Lieu">
            <button type="button" aria-pressed={!openWater} onClick={() => setOpenWater(false)}>Piscine</button>
            <button type="button" aria-pressed={openWater} onClick={() => setOpenWater(true)}>Mer ou lac</button>
          </div>
        </>
      )}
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
          <label htmlFor="outing-date">Date</label>
          <input id="outing-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="outing-time">Départ</label>
          <input id="outing-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <button type="button" className="primary wide" disabled={!input || !!problem || busy} onClick={save}>
        Enregistrer
      </button>
      {old && (
        <button type="button" className="danger wide" onClick={remove}>
          {words.remove}
        </button>
      )}
    </main>
  )
}
