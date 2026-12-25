import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TodayScreen } from '../app/TodayScreen'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { createSavedMeal } from './savedMealsRepo'

beforeEach(async () => {
  await resetDb()
  location.hash = '#/aujourdhui?d=2026-11-20'
})

test('3 touchers maximum : « + Nouveau repas » puis le repas enregistré', async () => {
  await createSavedMeal('Mon petit-déj', [
    { foodRef: 'ciqual:1', foodName: "Flocons d'avoine", grams: 80, per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 } },
  ])
  render(<TodayScreen />)
  await userEvent.click(screen.getByRole('button', { name: '+ Nouveau repas' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Mon petit-déj' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Mon petit-déj', expanded: false }))
  expect(await screen.findByText("Flocons d'avoine")).toBeInTheDocument()
  expect(await db.meals.count()).toBe(1)
})

test('« Enregistrer ce repas » depuis le menu du repas', async () => {
  const { createMeal, addEntry } = await import('../journal/journalRepo')
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Riz', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }, source: 'ciqual' }, 200)
  vi.spyOn(window, 'prompt').mockReturnValue('Mon déjeuner')
  render(<TodayScreen />)
  await userEvent.click(await screen.findByRole('button', { name: 'Déjeuner', expanded: false }))
  await userEvent.click(screen.getByRole('button', { name: 'Options du repas Déjeuner' }))
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer ce repas' }))
  expect(window.prompt).toHaveBeenCalledWith('Nom du repas enregistré', 'Déjeuner')
  await vi.waitFor(async () => expect((await db.savedMeals.toArray())[0]?.name).toBe('Mon déjeuner'))
})
