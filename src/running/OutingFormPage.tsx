import { useState } from 'react'
import type { Ride, RunFeeling, Swim } from '../db/types'
import { NBSP } from '../lib/text'
import { parseDecimal } from '../lib/parseDecimal'
import { formatMeters } from '../workout/format'
import { formatKm, kmNumber } from './format'
import { Choice, GroupLabel, OutingPage, OutingShell, UnitField, useStart, useTyping, type FormKind, type FormProps } from './OutingShell'
import type { Effort } from './runs'
import type { OutingInput } from './runsRepo'

/** Une sortie, avec tout ce qu'un sport peut y ajouter. */
type AnyOuting = Ride & Swim
type Input = OutingInput<AnyOuting>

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
export interface OutingKind extends FormKind<AnyOuting, Input> {
  words: { add: string; edit: string; remove: string; confirm: string }
  speed: { label: string; of: (e: Effort) => string }
  /** On y note des mètres grimpés. */
  climbs?: true
  /** On y choisit la piscine, ou la mer et les lacs. */
  places?: true
  distance: DistanceUnit
  problem: (input: Input, now: Date) => string | null
}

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

/** Noter une sortie de quelques kilomètres, ou en corriger une. */
export const OutingFormPage = ({ kind, params }: { kind: OutingKind; params: URLSearchParams }) => (
  <OutingPage kind={kind} params={params} form={(props) => <OutingForm kind={kind} {...props} />} />
)

function OutingForm({ kind, old, back, day }: { kind: OutingKind } & FormProps<AnyOuting>) {
  const { words, speed, distance } = kind
  const [length, setLength] = useState(old ? distance.write(old.meters) : '')
  const [duration, setDuration] = useState<Duration>(old ? durationOf(old.seconds) : ['', '', ''])
  const [climbText, setClimb] = useState(old?.climb ? String(old.climb) : '')
  const [openWater, setOpenWater] = useState(old?.openWater ?? false)
  const [feeling, setFeeling] = useState<RunFeeling | undefined>(old?.feeling)
  const { typing, focus } = useTyping()

  const meters = distance.read(length)
  const seconds = secondsOf(duration)
  const climb = wholeMeters(climbText)
  const start = useStart({ old, day }, seconds ?? 0)
  const { date, time } = start

  const input: Input | null =
    meters && seconds && climb !== null && date && time
      ? { date, time, meters, seconds, ...(climb ? { climb } : {}), ...(openWater ? { openWater } : {}), ...(feeling ? { feeling } : {}) }
      : null
  const unreadable =
    length.trim() && !meters ? `Écris la distance en ${distance.name}, par exemple${NBSP}${distance.example}.`
    : climb === null ? `Écris le dénivelé en mètres, par exemple${NBSP}520.`
    : null
  const problem = unreadable ?? (input && kind.problem(input, new Date()))

  return (
    <OutingShell
      kind={kind}
      old={old}
      back={back}
      title={old ? words.edit : words.add}
      start={start}
      feeling={feeling}
      onFeeling={setFeeling}
      input={problem ? null : input}
      remove={{ label: words.remove, confirm: old ? `${words.confirm} ${distance.format(old.meters)}` : '' }}
    >
      <GroupLabel>Distance</GroupLabel>
      <UnitField name={`Distance en ${distance.name}`} unit={distance.unit} keyboard={distance.keyboard} value={length} onChange={setLength} focus={focus} />
      <GroupLabel>Durée</GroupLabel>
      <div className="duration" role="group" aria-label="Durée">
        {DURATION.map(({ name, unit }, i) => (
          <UnitField
            key={unit}
            name={name}
            unit={unit}
            placeholder="0"
            value={duration[i]}
            onChange={(text) => {
              setDuration(duration.map((v, j) => (j === i ? text : v)) as Duration)
              start.typed()
            }}
            focus={focus}
          />
        ))}
      </div>
      {kind.climbs && (
        <>
          <GroupLabel>Dénivelé positif (facultatif)</GroupLabel>
          <UnitField name="Dénivelé positif en mètres" unit="m" value={climbText} onChange={setClimb} focus={focus} />
        </>
      )}
      <p className="pace" role="status" aria-label={speed.label}>
        <span>{speed.label}</span>
        <strong>{meters && seconds ? speed.of({ meters, seconds }) : '—'}</strong>
      </p>
      {problem && !typing && <p className="field-error" role="alert">{problem}</p>}
      {kind.places && <Choice name="Lieu" options={[[false, 'Piscine'], [true, 'Mer ou lac']]} value={openWater} onPick={setOpenWater} />}
    </OutingShell>
  )
}
