import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { CustomFood } from '../db/types'
import { CustomFoodForm } from './CustomFoodForm'
import { deleteCustomFood } from './foodsRepo'

export function MyFoodsPage() {
  const foods = useLiveQuery(async () => (await db.customFoods.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fr'))) ?? []
  const [editing, setEditing] = useState<CustomFood | 'new' | null>(null)

  const onDelete = async (f: CustomFood) => {
    if (!window.confirm('Supprimer cet aliment ? Tes repas déjà notés ne changent pas.')) return
    await deleteCustomFood(f.id)
  }

  if (editing) {
    return (
      <main className="page">
        <h1>{editing === 'new' ? 'Nouvel aliment' : "Modifier l'aliment"}</h1>
        <CustomFoodForm initial={editing === 'new' ? undefined : editing} onSaved={() => setEditing(null)} onCancel={() => setEditing(null)} />
      </main>
    )
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.settings} />
      <h1>Mes aliments</h1>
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
                <button aria-label={`Modifier ${f.name}`} onClick={() => setEditing(f)}>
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
      <button className="primary" style={{ width: '100%', marginTop: 16 }} onClick={() => setEditing('new')}>
        Créer un aliment
      </button>
    </main>
  )
}
