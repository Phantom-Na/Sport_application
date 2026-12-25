import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addWater, fmtLiters, getWaterMl, useWaterTargetMl } from './waterRepo'

/** Eau bue le jour `date`, face à la cible. Pas de garde contre le double toucher : deux verres, deux touchers. */
export function WaterTile({ date }: { date: string }) {
  const ml = useLiveQuery(() => getWaterMl(date), [date])
  const target = useWaterTargetMl()
  const [open, setOpen] = useState(false)
  return (
    <section className="tile water">
      <div className="tile-head">
        <h2>
          <button className="tile-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span className="sr-only">Eau</span>{' '}
            {ml !== undefined && target !== undefined && <span data-testid="water-amount">{`${fmtLiters(ml)} / ${fmtLiters(target)} L`}</span>}
          </button>
        </h2>
        <button className="tile-side text" onClick={() => void addWater(date, 250)}>
          + 25 cl
        </button>
      </div>
      {open && (
        <div className="tile-body water-buttons">
          <button disabled={!ml} onClick={() => void addWater(date, -250)}>
            − 25 cl
          </button>
          <button onClick={() => void addWater(date, 500)}>+ 50 cl</button>
        </div>
      )}
    </section>
  )
}
