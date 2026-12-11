import { useState } from 'react'
import { PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { CustomFood } from '../db/types'
import { FoodEditor, MyFoodsSection } from '../foods/MyFoods'
import { SavedMealsSection } from '../savedMeals/SavedMealsSection'

export type NutritionTab = 'repas' | 'complements'

const TABS: { tab: NutritionTab; label: string; path: string }[] = [
  { tab: 'repas', label: 'Repas', path: ROUTES.nutrition },
  { tab: 'complements', label: 'Compléments', path: ROUTES.supplements },
]

type Editing = { kind: 'food'; food: CustomFood | 'new' }

/** Onglet Nutrition : sélecteur Repas | Compléments ; un formulaire ouvert prend toute la page. */
export function NutritionPage({ tab }: { tab: NutritionTab }) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const done = () => setEditing(null)

  if (editing?.kind === 'food') return <FoodEditor food={editing.food} onDone={done} />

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
          <SavedMealsSection />
          <MyFoodsSection onEdit={(food) => setEditing({ kind: 'food', food })} />
        </>
      )}
    </main>
  )
}
