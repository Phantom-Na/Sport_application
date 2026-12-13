import { useState } from 'react'
import { PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { CustomFood, Supplement } from '../db/types'
import { DayTemplatesSection } from '../dayTemplates/DayTemplatesSection'
import { FoodEditor, MyFoodsSection } from '../foods/MyFoods'
import { RecipeEditor } from '../recipes/RecipeEditor'
import { RecipesSection } from '../recipes/RecipesSection'
import { SavedMealsSection } from '../savedMeals/SavedMealsSection'
import { SupplementEditor } from '../supplements/SupplementEditor'
import { SupplementsSection } from '../supplements/SupplementsSection'

export type NutritionTab = 'repas' | 'complements'

const TABS: { tab: NutritionTab; label: string; path: string }[] = [
  { tab: 'repas', label: 'Repas', path: ROUTES.nutrition },
  { tab: 'complements', label: 'Compléments', path: ROUTES.supplements },
]

type Editing =
  | { kind: 'food'; food: CustomFood | 'new' }
  | { kind: 'recipe'; recipe: CustomFood | 'new' }
  | { kind: 'supplement'; supplement: Supplement | 'new' }

/** Onglet Nutrition : sélecteur Repas | Compléments ; un formulaire ouvert prend toute la page. */
export function NutritionPage({ tab }: { tab: NutritionTab }) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const done = () => setEditing(null)

  if (editing?.kind === 'food') return <FoodEditor food={editing.food} onDone={done} />
  if (editing?.kind === 'recipe') return <RecipeEditor recipe={editing.recipe} onDone={done} />
  if (editing?.kind === 'supplement') return <SupplementEditor supplement={editing.supplement} onDone={done} />

  const here = TABS.find((t) => t.tab === tab)!.path
  return (
    <main className="page">
      <PageHeader title="Nutrition" from={here} />
      <nav className="subtabs" aria-label="Sous-onglets Nutrition">
        {TABS.map((t) => (
          <a key={t.tab} href={`#${t.path}`} className={t.tab === tab ? 'active' : undefined} aria-current={t.tab === tab ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {tab === 'repas' && (
        <>
          <DayTemplatesSection />
          <SavedMealsSection />
          <RecipesSection onEdit={(recipe) => setEditing({ kind: 'recipe', recipe })} />
          <MyFoodsSection onEdit={(food) => setEditing({ kind: 'food', food })} />
        </>
      )}
      {tab === 'complements' && <SupplementsSection onEdit={(supplement) => setEditing({ kind: 'supplement', supplement })} />}
    </main>
  )
}
