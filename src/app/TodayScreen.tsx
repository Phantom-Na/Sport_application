import { DayTemplateActions } from '../dayTemplates/DayTemplateActions'
import { AddFoodToMeal } from '../journal/AddFoodToMeal'
import { AddSavedMealToMeal } from '../journal/AddSavedMealToMeal'
import { TodayPage } from '../journal/TodayPage'
import { SavedMealPicker, useSavedMeals } from '../savedMeals/SavedMealPicker'
import { addSavedMealAsNewMeal, saveMealAsTemplate } from '../savedMeals/savedMealsRepo'

/** Écran « Aujourd'hui » complet : le journal et ses actions. */
export function TodayScreen() {
  const saved = useSavedMeals() ?? []
  return (
    <TodayPage
      ext={{
        mealQuickAdd: (meal) => <AddFoodToMeal meal={meal} compact />,
        mealActions: (meal) => (
          <>
            <AddFoodToMeal meal={meal} />
            <AddSavedMealToMeal meal={meal} />
          </>
        ),
        mealMenuExtra: (meal) => (
          <button
            onClick={async () => {
              const name = window.prompt('Nom du repas enregistré', meal.name)
              if (name && name.trim()) await saveMealAsTemplate(meal.id, name)
            }}
          >
            Enregistrer ce repas
          </button>
        ),
        newMealExtra: ({ date, time, done }) =>
          saved.length > 0 && (
            <>
              <h3>Ou un repas enregistré</h3>
              <SavedMealPicker
                meals={saved}
                onPick={async (m) => {
                  await addSavedMealAsNewMeal(m.id, date, time)
                  done()
                }}
              />
            </>
          ),
        dayActions: ({ date, hasFood }) => <DayTemplateActions date={date} hasFood={hasFood} />,
      }}
    />
  )
}
