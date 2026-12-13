import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import type { MeasureKey, Measurement } from '../db/types'
import { toLocalDateKey } from '../lib/dates'
import { deleteMeasurement, listMeasurements, saveMeasurement } from './bodyRepo'
import { evolution, fmtCm, fmtDelta, MEASURES, parseCm } from './measures'
import { fmtDay } from './photos'

type Texts = Record<MeasureKey, string>

const num = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
const textsOf = (m?: Measurement): Texts =>
  Object.fromEntries(MEASURES.map(({ key }) => [key, m?.cm[key] !== undefined ? num(m.cm[key]!) : ''])) as Texts
const summary = (m: Measurement) =>
  MEASURES.filter(({ key }) => m.cm[key] !== undefined)
    .map(({ key, label }) => `${label} ${num(m.cm[key]!)}`)
    .join(' · ')

/** Mensurations : une fiche par date, l'évolution de chaque mesure, la liste des fiches. */
export function MeasurementsPage() {
  const list = useLiveQuery(listMeasurements)
  const [date, setDate] = useState(() => toLocalDateKey(new Date()))
  // Les champs suivent la date choisie : une date déjà notée remplit la saisie avec sa fiche ; vers une date sans fiche,
  // ce qui vient d'être tapé (`typed`, pas encore enregistré) est gardé, pour corriger la date sans tout retaper.
  const [form, setForm] = useState<{ date: string; texts: Texts; typed: boolean }>()
  const [left, setLeft] = useState<Set<MeasureKey>>(new Set())
  const [message, setMessage] = useState<string>()
  if (list && form?.date !== date) {
    const fiche = list.find((m) => m.date === date)
    const keep = !fiche && !!form?.typed
    setForm({ date, texts: keep ? form.texts : textsOf(fiche), typed: keep })
    setLeft(new Set())
  }
  const texts = form?.texts ?? textsOf()
  const parsed = MEASURES.map(({ key }) => [key, parseCm(texts[key])] as const)
  const invalid = parsed.some(([, v]) => v === 'invalid')
  const cm = Object.fromEntries(parsed.filter(([, v]) => typeof v === 'number')) as Measurement['cm']
  const canSave = !!date && !invalid && Object.keys(cm).length > 0

  const onSave = async () => {
    if (!canSave) return
    await saveMeasurement(date, cm)
    setForm({ date, texts, typed: false })
    setMessage(`Fiche du ${fmtDay(date)} enregistrée.`)
  }
  const onDelete = async (m: Measurement) => {
    if (!window.confirm(`Supprimer la fiche du ${fmtDay(m.date)} ?`)) return
    await deleteMeasurement(m.id)
  }
  const rows = evolution(list ?? [])

  return (
    <main className="page">
      <BackLink to={ROUTES.profile} />
      <h1>Mensurations</h1>
      <p className="muted">Mesure le matin, toujours du même côté.</p>
      <div className="card">
        <label htmlFor="measure-date">Date de la mesure</label>
        <input
          id="measure-date"
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value)
            setMessage(undefined)
          }}
        />
        <div className="measure-grid">
          {MEASURES.map(({ key, label, hint }) => {
            const error = left.has(key) && parseCm(texts[key]) === 'invalid'
            return (
              <div key={key} className="measure-field">
                <label htmlFor={`measure-${key}`}>
                  {label}
                  {hint && <small className="muted"> {hint}</small>}
                </label>
                <input
                  id={`measure-${key}`}
                  inputMode="decimal"
                  placeholder="cm"
                  value={texts[key]}
                  aria-invalid={error || undefined}
                  aria-describedby={error ? `measure-${key}-error` : undefined}
                  onChange={(e) => {
                    setForm({ date, texts: { ...texts, [key]: e.target.value }, typed: true })
                    setLeft((s) => new Set([...s].filter((k) => k !== key)))
                    setMessage(undefined)
                  }}
                  onBlur={() => setLeft((s) => new Set(s).add(key))}
                />
                {error && (
                  <p id={`measure-${key}-error`} className="field-error">
                    De 10 à 250 cm
                  </p>
                )}
              </div>
            )
          })}
        </div>
        <button type="button" className="primary wide" disabled={!canSave} onClick={onSave}>
          Enregistrer
        </button>
        {message && (
          <p role="status" className="muted small measure-status">
            {message}
          </p>
        )}
      </div>

      {rows.length > 0 && (
        <>
          <h2>Évolution</h2>
          <div className="card">
            <table className="evolution" aria-label="Évolution">
              <thead>
                <tr>
                  <th scope="col">Mesure</th>
                  <th scope="col">Au début</th>
                  <th scope="col">Maintenant</th>
                  <th scope="col">Écart</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key}>
                    <th scope="row">{r.label}</th>
                    <td>{fmtCm(r.first)}</td>
                    <td>{fmtCm(r.last)}</td>
                    <td>{r.delta !== undefined ? fmtDelta(r.delta) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {list && list.length > 0 && (
        <>
          <h2 id="fiches-title">Fiches</h2>
          <ul className="card choice-list measure-fiches" aria-labelledby="fiches-title">
            {[...list].reverse().map((m) => (
              <li key={m.id}>
                <span className="choice-text">
                  <strong>{fmtDay(m.date)}</strong>
                  <span className="muted small measure-summary">{summary(m)}</span>
                </span>
                <span className="row-actions">
                  <button
                    type="button"
                    aria-label={`Modifier la fiche du ${fmtDay(m.date)}`}
                    onClick={() => {
                      setDate(m.date)
                      setMessage(undefined)
                      window.scrollTo(0, 0)
                    }}
                  >
                    Modifier
                  </button>
                  <button type="button" className="danger" aria-label={`Supprimer la fiche du ${fmtDay(m.date)}`} onClick={() => onDelete(m)}>
                    Supprimer
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
