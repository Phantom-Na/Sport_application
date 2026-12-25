import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, safeReturn } from '../app/nav'
import { replaceWith } from '../app/router'
import type { RunFeeling } from '../db/types'
import { nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import type { Outing } from './runs'

/** Ce qui change d'un sport à l'autre autour des champs d'un formulaire. */
export interface FormKind<T extends Outing, I> {
  theme: string
  routes: { home: string; done: string }
  /** Nom de la page du sport, où ramène une sortie introuvable. */
  home: string
  unknown: string
  find: (id: string) => Promise<T | undefined>
  add: (input: I) => Promise<string>
  update: (id: string, input: I) => Promise<void>
  remove: (id: string) => Promise<void>
}

/** `old` : la sortie à corriger ; `back` : l'écran où revenir ; `day` : le jour du Journal d'où l'on vient. */
export interface FormProps<T> {
  old?: T
  back: string
  day: string | null
}

/** La page d'un formulaire : noter une sortie après coup, ou en corriger une (`?id=`). */
export function OutingPage<T extends Outing, I>({ kind, params, form }: { kind: FormKind<T, I>; params: URLSearchParams; form: (props: FormProps<T>) => ReactNode }) {
  const id = params.get('id')
  const back = safeReturn(params.get('retour'), kind.routes.home)
  const existing = useLiveQuery(async () => (id ? ((await kind.find(id)) ?? null) : null), [id])
  if (!id) return form({ back, day: params.get('d') })
  if (existing === undefined) return <main className={`page ${kind.theme}`} aria-busy="true" />
  if (existing === null)
    return (
      <main className={`page ${kind.theme}`}>
        <p className="card">{kind.unknown}</p>
        <a className="button-link primary" href={`#${kind.routes.home}`}>{kind.home}</a>
      </main>
    )
  return form({ old: existing, back, day: null })
}

/** Jour et heure du départ. Tant qu'on n'y a pas touché : l'heure de la saisie moins la durée, la veille si la sortie passe minuit. */
export function useStart({ old, day }: Pick<FormProps<Outing>, 'old' | 'day'>, seconds: number) {
  const [pickedDate, setDate] = useState<string | undefined>(old?.date)
  const [pickedTime, setTime] = useState<string | undefined>(old?.time)
  // Elle ne suit pas l'horloge : un formulaire repris le lendemain enregistrerait un autre jour que celui qu'il montre.
  const [asOf, setAsOf] = useState(() => new Date())
  const started = new Date(asOf.getTime() - seconds * 1000)
  const date = pickedDate ?? (day && day !== toLocalDateKey(asOf) ? day : toLocalDateKey(started))
  const time = pickedTime ?? (date === toLocalDateKey(started) ? nowTimeHHMM(started) : '12:00')
  return {
    date,
    time,
    setDate,
    setTime,
    /** La durée vient d'être tapée : le départ proposé se compte à partir de maintenant. */
    typed: () => setAsOf(new Date()),
  }
}

/** Pendant la frappe, « 4 » n'est que le début de « 43 » : on ne corrige pas trop tôt. */
export function useTyping() {
  const [typing, setTyping] = useState(false)
  return { typing, focus: { onFocus: () => setTyping(true), onBlur: () => setTyping(false) } }
}

interface UnitFieldProps {
  name: string
  unit: string
  value: string
  onChange: (text: string) => void
  keyboard?: 'decimal' | 'numeric'
  placeholder?: string
  focus: ReturnType<typeof useTyping>['focus']
}

/** Une grande case et son unité à droite. */
export const UnitField = ({ name, unit, value, onChange, keyboard = 'numeric', placeholder, focus }: UnitFieldProps) => (
  <div className="unit-field">
    <input aria-label={name} inputMode={keyboard} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} {...focus} />
    <span aria-hidden="true">{unit}</span>
  </div>
)

export const GroupLabel = ({ children }: { children: ReactNode }) => <p className="group-label" aria-hidden="true">{children}</p>

/** Deux ou trois boutons, dont un choisi. */
export const Choice = <V extends string | boolean>({ name, label = name, options, value, onPick }: { name: string; label?: string; options: [value: V, label: string][]; value: V | undefined; onPick: (value: V) => void }) => (
  <>
    <GroupLabel>{label}</GroupLabel>
    <div className={options.length === 2 ? 'feelings two' : 'feelings'} role="group" aria-label={name}>
      {options.map(([option, text]) => (
        <button type="button" key={text} aria-pressed={value === option} onClick={() => onPick(option)}>{text}</button>
      ))}
    </div>
  </>
)

const FEELINGS: [RunFeeling, string][] = [
  ['facile', 'Facile'],
  ['normal', 'Normal'],
  ['dur', 'Dur'],
]

interface OutingShellProps<T extends Outing, I> {
  kind: FormKind<T, I>
  old?: T
  back: string
  title: string
  start: ReturnType<typeof useStart>
  feeling: RunFeeling | undefined
  onFeeling: (feeling: RunFeeling | undefined) => void
  /** Ce qui sera enregistré ; `null` tant qu'il manque quelque chose. */
  input: I | null
  /** Le bouton pour supprimer, et le début de la question : « Supprimer la course de 8 km ». */
  remove: { label: string; confirm: string }
  /** Les champs propres au sport. */
  children: ReactNode
}

/** Le formulaire d'une sortie : le titre, les champs du sport, puis le ressenti, le départ et l'enregistrement. */
export function OutingShell<T extends Outing, I>({ kind, old, back, title, start, feeling, onFeeling, input, remove, children }: OutingShellProps<T, I>) {
  const { theme, routes } = kind
  const [busy, runSave] = useInFlight(TAP_GUARD_MS)
  const done = (id: string, fresh: boolean) => replaceWith(`${routes.done}?id=${id}${fresh ? '&nouveau=1' : ''}&retour=${encodeURIComponent(back)}`)
  const save = () =>
    runSave(async () => {
      if (!input) return
      if (old) await kind.update(old.id, input)
      done(old?.id ?? (await kind.add(input)), !old)
    })
  const drop = async () => {
    if (!old) return
    const on = new Date(`${old.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    if (!window.confirm(`${remove.confirm} du ${on} ?`)) return
    await kind.remove(old.id)
    replaceWith(back)
  }
  return (
    <main className={`page ${theme}`}>
      <BackLink to={old ? `${routes.done}?id=${old.id}&retour=${encodeURIComponent(back)}` : back} />
      <h1>{title}</h1>
      {children}
      <Choice name="Ressenti" label="Ressenti (facultatif)" options={FEELINGS} value={feeling} onPick={(f) => onFeeling(f === feeling ? undefined : f)} />
      <div className="row">
        <div>
          <label htmlFor="outing-date">Date</label>
          <input id="outing-date" type="date" max={toLocalDateKey(new Date())} value={start.date} onChange={(e) => start.setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="outing-time">Départ</label>
          <input id="outing-time" type="time" value={start.time} onChange={(e) => start.setTime(e.target.value)} />
        </div>
      </div>
      <button type="button" className="primary wide" disabled={!input || busy} onClick={save}>
        Enregistrer
      </button>
      {old && (
        <button type="button" className="danger wide" onClick={drop}>
          {remove.label}
        </button>
      )}
    </main>
  )
}
