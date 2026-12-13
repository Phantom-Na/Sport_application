import { useLiveQuery } from 'dexie-react-hooks'
import type { CustomFood } from '../db/types'
import { fmtInt } from '../journal/format'
import { missingValues, partGrams } from './recipeMath'
import { deleteRecipe, listRecipes } from './recipesRepo'

function detail(r: CustomFood): string {
  const part = r.recipe ? partGrams(r.recipe) : null
  const incomplete = r.recipe ? missingValues(r.recipe.items).length > 0 : false
  return `${fmtInt(r.per100.kcal)} kcal / 100 g${part !== null ? ` · 1 part = ${fmtInt(part)} g` : ''}${incomplete ? ' · valeurs incomplètes' : ''}`
}

/** Section « Mes recettes » du sous-onglet Nutrition › Repas. Modifier ou créer passe la main au formulaire (`onEdit`). */
export function RecipesSection({ onEdit }: { onEdit: (r: CustomFood | 'new') => void }) {
  const recipes = useLiveQuery(listRecipes) ?? []

  const onDelete = async (r: CustomFood) => {
    if (!window.confirm(`Supprimer « ${r.name} » ? Tes repas déjà notés ne changent pas.`)) return
    await deleteRecipe(r.id)
  }

  return (
    <section>
      <h2>Mes recettes</h2>
      {recipes.length === 0 ? (
        <p className="muted">Un plat maison ? Crée sa recette une fois, puis ajoute-le à tes repas en grammes ou en parts.</p>
      ) : (
        <ul className="list">
          {recipes.map((r) => (
            <li key={r.id} className="entry-row">
              <span className="entry-main">
                <span className="entry-name">{r.name}</span>
                <span className="muted small">{detail(r)}</span>
              </span>
              <span className="entry-actions">
                <button aria-label={`Modifier ${r.name}`} onClick={() => onEdit(r)}>
                  Modifier
                </button>
                <button className="danger" aria-label={`Supprimer ${r.name}`} onClick={() => onDelete(r)}>
                  Supprimer
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <button className="primary" style={{ width: '100%', marginTop: 16 }} onClick={() => onEdit('new')}>
        Créer une recette
      </button>
    </section>
  )
}
