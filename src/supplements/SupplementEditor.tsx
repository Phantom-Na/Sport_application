import { useState } from 'react'
import type { Supplement, SupplementFood } from '../db/types'
import { AddFoodFlow } from '../foods/AddFoodFlow'
import { fmtGrams } from '../journal/format'
import { useInFlight } from '../lib/useInFlight'
import { kcalProt, supplementNutrients } from './format'
import { deleteSupplement, saveSupplement } from './supplementsRepo'

/**
 * Formulaire d'un complément, à la place de la page. « Relier », « Changer » et « Ne plus compter » ne changent que le
 * formulaire : rien n'est enregistré avant « Enregistrer ».
 */
export function SupplementEditor({ supplement, onDone }: { supplement: Supplement | 'new'; onDone: () => void }) {
  const initial = supplement === 'new' ? undefined : supplement
  const [name, setName] = useState(initial?.name ?? '')
  const [dose, setDose] = useState(initial?.dose ?? '')
  const [food, setFood] = useState<SupplementFood | undefined>(initial?.food)
  const [linking, setLinking] = useState(false)
  const [busy, run] = useInFlight()

  const save = () =>
    run(async () => {
      await saveSupplement({ id: initial?.id, name, dose, food })
      onDone()
    })

  const remove = () => {
    if (!initial || !window.confirm(`Supprimer « ${initial.name} » ? Les jours où tu l'as coché ne changent pas.`)) return
    run(async () => {
      await deleteSupplement(initial.id)
      onDone()
    })
  }

  return (
    <main className="page">
      <h1>{initial ? 'Modifier le complément' : 'Nouveau complément'}</h1>
      <label htmlFor="sup-name">Nom</label>
      <input id="sup-name" autoFocus={!initial} value={name} onChange={(e) => setName(e.target.value)} placeholder="Créatine" />
      <label htmlFor="sup-dose">Dose</label>
      <input id="sup-dose" value={dose} onChange={(e) => setDose(e.target.value)} placeholder="5 g, 2 gélules…" />
      <h2>Calories</h2>
      <div className="supp-link">
        {food ? (
          <>
            <p>{`${food.foodName} · ${fmtGrams(food.grams)} — ${kcalProt(supplementNutrients(food))}`}</p>
            <div className="row">
              <button onClick={() => setLinking(true)}>Changer</button>
              <button onClick={() => setFood(undefined)}>Ne plus compter</button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Ne compte pas dans les calories.</p>
            <button onClick={() => setLinking(true)}>Relier à un aliment</button>
          </>
        )}
      </div>
      <div className="row" style={{ marginTop: 20 }}>
        <button onClick={onDone}>Annuler</button>
        <button className="primary" disabled={!name.trim() || busy} onClick={save}>
          Enregistrer
        </button>
      </div>
      {initial && (
        <button className="danger" style={{ width: '100%', marginTop: 28 }} disabled={busy} onClick={remove}>
          Supprimer ce complément
        </button>
      )}
      {linking && (
        <AddFoodFlow
          onAdd={async (f, grams) => {
            setFood({ foodRef: f.ref, foodName: f.name, grams, per100: { ...f.per100 } })
            setLinking(false)
          }}
          onClose={() => setLinking(false)}
        />
      )}
    </main>
  )
}
