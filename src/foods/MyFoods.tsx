import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { CustomFood } from '../db/types'
import { CustomFoodForm } from './CustomFoodForm'
import { deleteCustomFood } from './foodsRepo'

/** Section « Mes aliments » du sous-onglet Nutrition › Repas. Modifier ou créer passe la main au formulaire (`onEdit`). */
export function MyFoodsSection({ onEdit }: { onEdit: (f: CustomFood | 'new') => void }) {
  const foods = useLiveQuery(async () => (await db.customFoods.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fr'))) ?? []

  const onDelete = async (f: CustomFood) => {
    if (!window.confirm('Supprimer cet aliment ? Tes repas déjà notés ne changent pas.')) return
    await deleteCustomFood(f.id)
  }

  return (
    <section>
      <h2>Mes aliments</h2>
      {foods.length === 0 ? (
        <p className="muted">Aucun aliment perso pour l'instant. Crée-en un en recopiant une étiquette (whey, produit de marque…).</p>
      ) : (
        <ul className="list">
          {foods.map((f) => (
            <li key={f.id} className="entry-row">
              <span className="entry-main">
                <span className="entry-name">{f.name}</span>
                <span className="muted small">{Math.round(f.per100.kcal)} kcal / 100 g</span>
              </span>
              <span className="entry-actions">
                <button aria-label={`Modifier ${f.name}`} onClick={() => onEdit(f)}>
                  Modifier
                </button>
                <button className="danger" aria-label={`Supprimer ${f.name}`} onClick={() => onDelete(f)}>
                  Supprimer
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <button className="primary" style={{ width: '100%', marginTop: 16 }} onClick={() => onEdit('new')}>
        Créer un aliment
      </button>
    </section>
  )
}

/** Formulaire d'un aliment perso, à la place de la page. */
export function FoodEditor({ food, onDone }: { food: CustomFood | 'new'; onDone: () => void }) {
  return (
    <main className="page">
      <h1>{food === 'new' ? 'Nouvel aliment' : "Modifier l'aliment"}</h1>
      <CustomFoodForm initial={food === 'new' ? undefined : food} onSaved={onDone} onCancel={onDone} />
    </main>
  )
}
