import { useState } from 'react'
import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { useLiveQuery } from 'dexie-react-hooks'
import { toLocalDateKey } from '../lib/dates'
import { parseDecimal } from '../lib/parseDecimal'
import { RHYTHM_MESSAGES, rhythmAdvice, weeklyAverages } from './weight'
import type { WeighIn } from '../db/types'
import { addWeighIn, deleteWeighIn, listWeighIns } from './weightRepo'
import { WeightChart } from './WeightChart'

const fmtKg = (kg: number) => `${kg.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg`
const fmtDate = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
/** Date de la liste : sans l'année quand c'est celle en cours, pour tenir sur une ligne sur un petit iPhone. */
const listDate = (key: string) =>
  key.slice(0, 4) === String(new Date().getFullYear())
    ? new Date(`${key}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
    : fmtDate(key)

export function WeightPage() {
  const weighIns = useLiveQuery(listWeighIns) ?? []
  const [date, setDate] = useState(() => toLocalDateKey(new Date()))
  const [kgText, setKgText] = useState('')
  const kg = parseDecimal(kgText)
  const averages = weeklyAverages(weighIns)
  const advice = rhythmAdvice(averages)

  const onDelete = async (w: WeighIn) => {
    if (!window.confirm(`Supprimer la pesée du ${fmtDate(w.date)} (${fmtKg(w.kg)}) ?`)) return
    await deleteWeighIn(w.id)
  }

  const onAdd = async () => {
    if (kg === null || !date) return
    await addWeighIn(date, kg)
    setKgText('')
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.profile} />
      <h1>Poids</h1>
      <p className="muted">Pèse-toi au moins une fois par semaine, le matin à jeun.</p>
      <div className="card">
        <div className="row">
          <div>
            <label htmlFor="weigh-date">Date</label>
            <input id="weigh-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="weigh-kg">Poids (kg)</label>
            <input id="weigh-kg" inputMode="decimal" value={kgText} onChange={(e) => setKgText(e.target.value)} placeholder="72,5" />
          </div>
        </div>
        <button className="primary" style={{ marginTop: 12, width: '100%' }} disabled={kg === null || !date} onClick={onAdd}>
          Ajouter
        </button>
      </div>
      <div className="card">
        <WeightChart weighIns={weighIns} averages={averages} />
        {advice && <p className="advice">{RHYTHM_MESSAGES[advice.kind]}</p>}
      </div>
      <h2>Pesées</h2>
      {weighIns.length === 0 ? (
        <p className="muted">Aucune pesée pour l'instant.</p>
      ) : (
        <ul className="list">
          {[...weighIns].reverse().map((w) => (
            <li key={w.id}>
              <span>{listDate(w.date)}</span>
              <strong className="nowrap">{fmtKg(w.kg)}</strong>
              <button className="danger" aria-label={`Supprimer la pesée du ${fmtDate(w.date)}`} onClick={() => onDelete(w)}>
                Supprimer
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
