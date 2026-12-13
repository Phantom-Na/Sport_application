import { useLiveQuery } from 'dexie-react-hooks'
import { addWater, fmtLiters, getWaterMl, useWaterTargetMl } from './waterRepo'

const BUTTONS: { label: string; ml: number }[] = [
  { label: '− 25 cl', ml: -250 },
  { label: '+ 25 cl', ml: 250 },
  { label: '+ 50 cl', ml: 500 },
]

/** Eau bue le jour `date`, face à la cible. Pas de garde contre le double toucher : deux verres, deux touchers. */
export function WaterCard({ date }: { date: string }) {
  const ml = useLiveQuery(() => getWaterMl(date), [date])
  const target = useWaterTargetMl()
  return (
    <section className="card water-card">
      <div className="water-head">
        <h2>Eau</h2>
        {ml !== undefined && target !== undefined && (
          <span className="water-amount" data-testid="water-amount">{`${fmtLiters(ml)} / ${fmtLiters(target)} L`}</span>
        )}
      </div>
      <div className="water-buttons">
        {BUTTONS.map((b) => (
          <button key={b.label} disabled={b.ml < 0 && !ml} onClick={() => void addWater(date, b.ml)}>
            {b.label}
          </button>
        ))}
      </div>
    </section>
  )
}
