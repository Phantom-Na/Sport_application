import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetCiqualCache } from '../foods/foodsRepo'
import { resetDb } from '../test/resetDb'
import { createSavedMeal } from './savedMealsRepo'
import { SavedMealsSection } from './SavedMealsSection'

const item = { foodRef: 'ciqual:1' as const, foodName: "Flocons d'avoine", grams: 80, per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 } }

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [[36018, 'Poulet, filet, sans peau, cuit', 157, 29.7, 0, 3.9]] }) }))
})

test('créer un repas enregistré de zéro', async () => {
  vi.spyOn(window, 'prompt').mockReturnValue('Midi poulet')
  render(<SavedMealsSection />)
  await userEvent.click(screen.getByRole('button', { name: 'Nouveau repas enregistré' }))
  await userEvent.type(await screen.findByLabelText('Rechercher un aliment'), 'poulet')
  await userEvent.click(await screen.findByRole('button', { name: /^Poulet, filet/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), '150')
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  await userEvent.click(screen.getByRole('button', { name: 'Terminé' }))
  const [saved] = await db.savedMeals.toArray()
  expect(saved.name).toBe('Midi poulet')
  expect(saved.items).toEqual([{ foodRef: 'ciqual:36018', foodName: 'Poulet, filet, sans peau, cuit', grams: 150, per100: { kcal: 157, protein: 29.7, carbs: 0, fat: 3.9 } }])
})

test('modifier les grammes d’une ligne', async () => {
  await createSavedMeal('Mon petit-déj', [item])
  render(<SavedMealsSection />)
  const input = await screen.findByLabelText("Grammes de Flocons d'avoine")
  await userEvent.clear(input)
  await userEvent.type(input, '100')
  await userEvent.tab()
  await vi.waitFor(async () => expect((await db.savedMeals.toArray())[0].items[0].grams).toBe(100))
})

test('retirer une ligne, renommer, supprimer', async () => {
  await createSavedMeal('Mon petit-déj', [item])
  vi.spyOn(window, 'prompt').mockReturnValue('Petit-déj léger')
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<SavedMealsSection />)
  const card = (await screen.findByRole('heading', { name: 'Mon petit-déj' })).closest('section')!
  await userEvent.click(within(card).getByRole('button', { name: "Retirer Flocons d'avoine" }))
  await vi.waitFor(async () => expect((await db.savedMeals.toArray())[0].items).toEqual([]))
  await userEvent.click(within(card).getByRole('button', { name: 'Renommer' }))
  await vi.waitFor(async () => expect((await db.savedMeals.toArray())[0].name).toBe('Petit-déj léger'))
  await userEvent.click(within(card).getByRole('button', { name: 'Supprimer' }))
  await vi.waitFor(async () => expect(await db.savedMeals.count()).toBe(0))
})

test('modifier A puis retirer B : la modification de A est gardée', async () => {
  const whey = { foodRef: 'custom:w' as const, foodName: 'Whey', grams: 30, per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } }
  await createSavedMeal('Mon petit-déj', [item, whey])
  render(<SavedMealsSection />)
  const input = await screen.findByLabelText("Grammes de Flocons d'avoine")
  await userEvent.clear(input)
  await userEvent.type(input, '120')
  await userEvent.click(screen.getByRole('button', { name: 'Retirer Whey' }))
  await vi.waitFor(async () => expect((await db.savedMeals.toArray())[0].items.map((i) => [i.foodName, i.grams])).toEqual([["Flocons d'avoine", 120]]))
})
