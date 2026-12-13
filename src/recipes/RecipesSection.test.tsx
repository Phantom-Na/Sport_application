import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { SavedMealItem } from '../db/types'
import { saveCustomFood } from '../foods/foodsRepo'
import { MyFoodsSection } from '../foods/MyFoods'
import { fmtInt } from '../journal/format'
import { NutritionPage } from '../nutrition/NutritionPage'
import { resetDb } from '../test/resetDb'
import { RecipesSection } from './RecipesSection'
import { saveRecipe } from './recipesRepo'

const pates: SavedMealItem = { foodRef: 'ciqual:1', foodName: 'Pâtes', grams: 500, per100: { kcal: 350, protein: 12, carbs: 70, fat: 1.5 } }
const sauce: SavedMealItem = { foodRef: 'custom:s', foodName: 'Sauce', grams: 300, per100: { kcal: 40, protein: 1.5, carbs: 7, fat: null } }

beforeEach(resetDb)

test('liste des recettes avec kcal / 100 g et la part', async () => {
  const ref = await saveRecipe({ name: 'Bolognaise', recipe: { items: [pates], cookedGrams: 2100, servings: 6 } })
  await saveRecipe({ name: 'Chili', recipe: { items: [pates, sauce] } })
  const onEdit = vi.fn()
  render(<RecipesSection onEdit={onEdit} />)
  expect(screen.getByRole('heading', { level: 2, name: 'Mes recettes' })).toBeInTheDocument()
  const bolo = (await screen.findByText('Bolognaise')).closest('li')!
  const kcal = (await db.customFoods.get(ref.slice(7)))!.per100.kcal
  expect(within(bolo).getByText(`${fmtInt(kcal)} kcal / 100 g · 1 part = 350 g`)).toBeInTheDocument()
  const chili = screen.getByText('Chili').closest('li')!
  expect(within(chili).getByText(/ kcal \/ 100 g · valeurs incomplètes$/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Modifier Bolognaise' }))
  expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Bolognaise' }))
  await userEvent.click(screen.getByRole('button', { name: 'Créer une recette' }))
  expect(onEdit).toHaveBeenLastCalledWith('new')
})

test("supprimer une recette depuis la liste, après confirmation", async () => {
  await saveRecipe({ name: 'Bolognaise', recipe: { items: [pates] } })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<RecipesSection onEdit={vi.fn()} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Supprimer Bolognaise' }))
  expect(confirm).toHaveBeenCalledWith('Supprimer « Bolognaise » ? Tes repas déjà notés ne changent pas.')
  await vi.waitFor(async () => expect(await db.customFoods.count()).toBe(0))
  confirm.mockRestore()
})

test("sans recette : la phrase d'invitation et le bouton", async () => {
  render(<RecipesSection onEdit={vi.fn()} />)
  expect(
    await screen.findByText('Un plat maison ? Crée sa recette une fois, puis ajoute-le à tes repas en grammes ou en parts.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Créer une recette' })).toBeInTheDocument()
})

test('Mes aliments ne montre plus les recettes', async () => {
  await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  await saveRecipe({ name: 'Bolognaise', recipe: { items: [pates] } })
  render(<MyFoodsSection onEdit={vi.fn()} />)
  expect(await screen.findByText('Whey')).toBeInTheDocument()
  expect(screen.queryByText('Bolognaise')).toBeNull()
})

test("Nutrition › Repas : Modifier ouvre le formulaire de recette, pas celui d'aliment", async () => {
  await saveRecipe({ name: 'Bolognaise', recipe: { items: [pates] } })
  render(<NutritionPage tab="repas" />)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Journées types', 'Repas enregistrés', 'Mes recettes', 'Mes aliments'])
  const buttons = await screen.findAllByRole('button', { name: 'Modifier Bolognaise' })
  expect(buttons).toHaveLength(1)
  await userEvent.click(buttons[0])
  expect(screen.getByRole('heading', { level: 1, name: 'Modifier la recette' })).toBeInTheDocument()
  expect(screen.getByLabelText('Nom')).toHaveValue('Bolognaise')
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(await screen.findByRole('heading', { level: 2, name: 'Mes recettes' })).toBeInTheDocument()
})
