import { useLiveQuery } from 'dexie-react-hooks'
import type { Supplement } from '../db/types'
import { fmtGrams } from '../journal/format'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { doseText, kcalProt, supplementNutrients } from './format'
import { listSupplements, moveSupplement } from './supplementsRepo'

/** Sous-onglet Nutrition › Compléments : la liste, dans l'ordre choisi. Toucher une ligne ouvre son formulaire (`onEdit`). */
export function SupplementsSection({ onEdit }: { onEdit: (s: Supplement | 'new') => void }) {
  const list = useLiveQuery(listSupplements)
  // Garde après le toucher, comme dans « Modifier la séance » : le second toucher d'un double toucher tomberait sinon
  // sur la flèche de la ligne qui vient de prendre la place, et annulerait l'échange.
  const [busy, run] = useInFlight(TAP_GUARD_MS)
  if (!list) return null
  const last = list.length - 1
  return (
    <section>
      <h2>Compléments alimentaires</h2>
      <p className="muted">Coche-les chaque jour dans le Journal de bord. Relie un complément à un aliment pour que ses calories comptent.</p>
      {list.length === 0 ? (
        <p className="muted">Aucun complément pour l'instant. Ajoute ceux que tu prends : créatine, whey, vitamines…</p>
      ) : (
        <ul className="list supp-list" inert={busy}>
          {list.map((s, i) => (
            <li key={s.id}>
              <button className="supp-open" aria-label={`Modifier ${s.name}`} onClick={() => onEdit(s)}>
                <span className="supp-main">
                  <span>
                    {s.name}
                    {s.dose && <span className="muted">{doseText(s.dose)}</span>}
                  </span>
                  {s.food && <span className="muted small">{`${s.food.foodName} ${fmtGrams(s.food.grams)} · ${kcalProt(supplementNutrients(s.food))}`}</span>}
                </span>
                <span className="chev" aria-hidden="true">
                  ›
                </span>
              </button>
              <span className="supp-actions">
                <button className="square" aria-label={`Monter ${s.name}`} disabled={i === 0 || busy} onClick={() => run(() => moveSupplement(s.id, -1))}>
                  ↑
                </button>
                <button className="square" aria-label={`Descendre ${s.name}`} disabled={i === last || busy} onClick={() => run(() => moveSupplement(s.id, 1))}>
                  ↓
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <button className="primary" style={{ width: '100%', marginTop: 16 }} onClick={() => onEdit('new')}>
        Ajouter un complément
      </button>
    </section>
  )
}
