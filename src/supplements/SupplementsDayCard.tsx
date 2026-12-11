import { useLiveQuery } from 'dexie-react-hooks'
import type { Nutrients, Supplement, SupplementIntake } from '../db/types'
import { useInFlight } from '../lib/useInFlight'
import { doseText, kcalProt, supplementNutrients } from './format'
import { listSupplements, takeSupplement, untakeSupplement } from './supplementsRepo'

interface Row {
  key: string
  supplementId: string
  supplement?: Supplement
  /** Ce qui s'affiche : la prise si elle est cochée (valeurs figées), sinon le complément actuel. */
  shown: { name: string; dose?: string; food?: { grams: number; per100: Nutrients } }
  taken: boolean
}

/** Carte « Compléments du jour » du Journal : une case par complément, plus les prises des compléments supprimés depuis. */
export function SupplementsDayCard({ date, intakes }: { date: string; intakes: SupplementIntake[] }) {
  const supplements = useLiveQuery(listSupplements)
  const [busy, run] = useInFlight()
  if (!supplements) return null
  const byId = new Map(intakes.map((i) => [i.supplementId, i]))
  const known = new Set(supplements.map((s) => s.id))
  const rows: Row[] = [
    ...supplements.map((s) => {
      const intake = byId.get(s.id)
      return { key: s.id, supplementId: s.id, supplement: s, shown: intake ?? s, taken: !!intake }
    }),
    ...intakes.filter((i) => !known.has(i.supplementId)).map((i) => ({ key: i.id, supplementId: i.supplementId, shown: i, taken: true })),
  ]
  if (rows.length === 0) return null
  const takenCount = rows.filter((r) => r.taken).length

  const toggle = (r: Row) =>
    run(() => (r.taken ? untakeSupplement(date, r.supplementId) : r.supplement ? takeSupplement(date, r.supplement) : undefined))

  return (
    <section className="card supp-day">
      <div className="supp-day-head">
        <h2>Compléments du jour</h2>
        <span className="supp-count">{`${takenCount} / ${rows.length}`}</span>
      </div>
      {rows.map((r) => (
        <label key={r.key} className={r.taken ? 'supp-row taken' : 'supp-row'}>
          <input type="checkbox" aria-label={`${r.shown.name} pris`} checked={r.taken} disabled={busy} onChange={() => toggle(r)} />
          <span className="name">
            {r.shown.name}
            {r.shown.dose && <span className="muted">{doseText(r.shown.dose)}</span>}
          </span>
          {r.shown.food && <span className="kcal">{`+${kcalProt(supplementNutrients(r.shown.food))}`}</span>}
        </label>
      ))}
    </section>
  )
}
