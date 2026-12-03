import { AddFoodToMeal } from '../journal/AddFoodToMeal'
import { TodayPage } from '../journal/TodayPage'

/** Écran « Aujourd'hui » complet : le journal et ses actions. */
export function TodayScreen() {
  return <TodayPage ext={{ mealActions: (meal) => <AddFoodToMeal meal={meal} /> }} />
}
