import type { Nutrients, Supplement, SupplementIntake } from '../db/types'
import { doseText, kcalProt, supplementNutrients } from './format'
import { takeSupplement, untakeSupplement } from './supplementsRepo'

function Row({ shown, checked, onChange }: { shown: { name: string; dose?: string; food?: { grams: number; per100: Nutrients } }; checked: boolean; onChange: () => void }) {
  return (
    <label className="supp-row">
      <input type="checkbox" aria-label={`${shown.name} pris`} checked={checked} onChange={onChange} />
      <span className="name">
        {shown.name}
        {shown.dose && <span className="dose">{doseText(shown.dose)}</span>}
      </span>
      {shown.food && <span className="kcal">{`+${kcalProt(supplementNutrients(shown.food))}`}</span>}
    </label>
  )
}

/** Les compléments pas encore pris ce jour-là ; `taken` : combien sont déjà cochés. */
export function ToTakeTile({ date, supplements, taken }: { date: string; supplements: Supplement[]; taken: number }) {
  return (
    <section className="tile gold">
      <div className="tile-head">
        <h2>Compléments</h2>
        <span className="supp-count">{`${taken} / ${taken + supplements.length}`}</span>
      </div>
      {supplements.map((s) => (
        <Row key={s.id} shown={s} checked={false} onChange={() => void takeSupplement(date, s)} />
      ))}
    </section>
  )
}

/** Des prises cochées à peu près en même temps : la copie figée au moment de la coche. Décocher se fait au même endroit. */
export function TakenTile({ date, intakes }: { date: string; intakes: SupplementIntake[] }) {
  return (
    <section className="tile gold" aria-label="Compléments pris">
      {intakes.map((i) => (
        <Row key={i.id} shown={i} checked onChange={() => void untakeSupplement(date, i.supplementId)} />
      ))}
    </section>
  )
}
