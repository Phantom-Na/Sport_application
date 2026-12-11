import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { addEntry, createMeal } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import { saveCustomFood } from './foodsRepo'
import { NutritionPage } from '../nutrition/NutritionPage'

beforeEach(resetDb)

test('liste triée par nom', async () => {
  await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  await saveCustomFood({ name: 'Barre', per100: { kcal: 350, protein: 30, carbs: 35, fat: 10 } })
  render(<NutritionPage tab="repas" />)
  const items = await screen.findAllByRole('listitem')
  expect(items.map((li) => li.querySelector('.entry-name')?.textContent)).toEqual(['Barre', 'Whey'])
})

test('Modifier ouvre le formulaire prérempli', async () => {
  await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  render(<NutritionPage tab="repas" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Whey' }))
  expect(screen.getByLabelText('Nom')).toHaveValue('Whey')
  expect(screen.getByLabelText('Calories (kcal / 100 g)')).toHaveValue('380')
})

test('supprimer un aliment déjà noté ne change pas le journal', async () => {
  const ref = await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  const mealId = await createMeal('2026-11-20', 'Collation', '10:00')
  await addEntry(mealId, { ref, name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 }, source: 'custom' }, 30)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<NutritionPage tab="repas" />)
  const item = (await screen.findByText('Whey')).closest('li')!
  await userEvent.click(within(item).getByRole('button', { name: 'Supprimer Whey' }))
  expect(confirm).toHaveBeenCalledWith('Supprimer cet aliment ? Tes repas déjà notés ne changent pas.')
  await vi.waitFor(async () => expect(await db.customFoods.count()).toBe(0))
  const [entry] = await db.entries.toArray()
  expect(entry).toMatchObject({ foodName: 'Whey', per100: { kcal: 380 } })
})

test('Mes aliments : le code-barres reste à la modification et peut être retiré', async () => {
  const ref = await saveCustomFood({ name: 'Skyr', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, barcode: '3017620422003' })
  const id = ref.slice('custom:'.length)
  render(<NutritionPage tab="repas" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Skyr' }))
  expect(screen.getByText('Code-barres 3017620422003')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Nom'))
  await userEvent.type(screen.getByLabelText('Nom'), 'Skyr nature')
  await userEvent.click(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  await vi.waitFor(async () => expect((await db.customFoods.get(id))?.name).toBe('Skyr nature'))
  expect((await db.customFoods.get(id))?.barcode).toBe('3017620422003')

  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Skyr nature' }))
  await userEvent.click(screen.getByRole('button', { name: 'Retirer le code' }))
  await vi.waitFor(async () => expect((await db.customFoods.get(id))?.barcode).toBeUndefined())
  await vi.waitFor(() => expect(screen.queryByText(/Code-barres/)).toBeNull())
  expect(screen.queryByRole('button', { name: 'Retirer le code' })).toBeNull()
  expect(screen.getByLabelText('Nom')).toHaveValue('Skyr nature')
})

test('Mes aliments : un aliment sans code ne montre ni code ni « Retirer le code »', async () => {
  await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  render(<NutritionPage tab="repas" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Whey' }))
  expect(screen.queryByText(/Code-barres/)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Retirer le code' })).toBeNull()
})
