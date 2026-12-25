import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { CustomFood, SavedMealItem } from '../db/types'
import { resetCiqualCache } from '../foods/foodsRepo'
import { resetDb } from '../test/resetDb'
import { RecipeEditor } from './RecipeEditor'
import { listRecipes, saveRecipe } from './recipesRepo'

const pates: SavedMealItem = { foodRef: 'ciqual:1', foodName: 'Pâtes sèches', grams: 500, per100: { kcal: 350, protein: 12, carbs: 70, fat: 1.5 } }
const sauce: SavedMealItem = { foodRef: 'custom:s', foodName: 'Sauce', grams: 300, per100: { kcal: 40, protein: 1.5, carbs: 7, fat: null } }
const WEIGHT_ERROR = /^Entre un poids entre 1 et 20\s000 g\.$/
const PARTS_ERROR = 'Entre un nombre entier de parts entre 1 et 50.'

async function stored(name: string, items: SavedMealItem[], extra: { cookedGrams?: number; servings?: number } = {}): Promise<CustomFood> {
  const ref = await saveRecipe({ name, recipe: { items, ...extra } })
  return (await db.customFoods.get(ref.slice('custom:'.length)))!
}

async function addIngredient(search: string, food: RegExp, grams: string) {
  await userEvent.click(screen.getByRole('button', { name: '+ Ingrédient' }))
  await userEvent.type(await screen.findByLabelText('Rechercher un aliment'), search)
  await userEvent.click(await screen.findByRole('button', { name: food }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), grams)
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  await userEvent.click(screen.getByRole('button', { name: 'Terminé' }))
}

const save = () => screen.getByRole('button', { name: 'Enregistrer' })
const noNaN = () => expect(document.body.textContent).not.toMatch(/NaN|Infinity/)

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ version: '2020', foods: [[1, 'Pâtes sèches', 350, 12, 70, 1.5], [2, 'Bœuf haché 5 %', 170, 20, 0, 5]] }),
    }),
  )
})

test('créer une recette : ingrédients, poids cuit, parts, résumé puis enregistrement', async () => {
  const onDone = vi.fn()
  render(<RecipeEditor recipe="new" onDone={onDone} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Nouvelle recette' })).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nom'), 'Bolognaise')
  await addIngredient('pâtes', /^Pâtes sèches/, '500')
  await addIngredient('boeuf', /^Bœuf haché/, '400')
  expect(screen.getByLabelText('Grammes de Pâtes sèches')).toHaveValue('500')
  expect(screen.getByText(/^Pèse le plat fini\. Sans poids, on prend celui des ingrédients \(900 g\)\.$/)).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Poids une fois cuit (g, facultatif)'), '2100')
  await userEvent.type(screen.getByLabelText('Nombre de parts (facultatif)'), '6')
  // 500 g × 350 + 400 g × 170 = 2 430 kcal pour 2 100 g → 116 / 100 g ; 350 g → 405 kcal.
  expect(screen.getByText(/^Pour 100 g : 116 kcal · 7 g prot\. · 17 g gluc\. · 1 g lip\.$/)).toBeInTheDocument()
  expect(screen.getByText(/^Par part \(350 g\) : 405 kcal · 23 g prot\.$/)).toBeInTheDocument()
  await userEvent.click(save())
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  const [r] = await listRecipes()
  expect(r.name).toBe('Bolognaise')
  expect(r.recipe).toEqual({
    items: [
      { foodRef: 'ciqual:1', foodName: 'Pâtes sèches', grams: 500, per100: { kcal: 350, protein: 12, carbs: 70, fat: 1.5 } },
      { foodRef: 'ciqual:2', foodName: 'Bœuf haché 5 %', grams: 400, per100: { kcal: 170, protein: 20, carbs: 0, fat: 5 } },
    ],
    cookedGrams: 2100,
    servings: 6,
  })
})

test('Enregistrer grisé : nom vide, aucun ingrédient, poids 0 ou 25000, parts 2,5 ou 60, grammes effacés', async () => {
  render(<RecipeEditor recipe={await stored('Bolo', [pates])} onDone={vi.fn()} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Modifier la recette' })).toBeInTheDocument()
  expect(save()).toBeEnabled()

  const name = screen.getByLabelText('Nom')
  expect(name).toHaveAttribute('maxLength', '60')
  await userEvent.clear(name)
  expect(save()).toBeDisabled()
  await userEvent.type(name, 'Bolo')
  expect(save()).toBeEnabled()

  const cooked = screen.getByLabelText('Poids une fois cuit (g, facultatif)')
  for (const bad of ['0', '25000', 'beaucoup']) {
    await userEvent.clear(cooked)
    await userEvent.type(cooked, bad)
    expect(save()).toBeDisabled()
    expect(screen.getByText(WEIGHT_ERROR)).toBeInTheDocument()
    noNaN()
  }
  await userEvent.clear(cooked)
  await userEvent.type(cooked, '2,1')
  expect(save()).toBeEnabled()
  await userEvent.clear(cooked)
  expect(screen.queryByText(WEIGHT_ERROR)).toBeNull()

  const parts = screen.getByLabelText('Nombre de parts (facultatif)')
  for (const bad of ['2,5', '60', '0']) {
    await userEvent.clear(parts)
    await userEvent.type(parts, bad)
    expect(save()).toBeDisabled()
    expect(screen.getByText(PARTS_ERROR)).toBeInTheDocument()
    noNaN()
  }
  await userEvent.clear(parts)
  expect(save()).toBeEnabled()

  const grams = screen.getByLabelText('Grammes de Pâtes sèches')
  await userEvent.clear(grams)
  expect(save()).toBeDisabled()
  expect(screen.getByText(WEIGHT_ERROR)).toBeInTheDocument()
  noNaN()
  await userEvent.type(grams, '20001')
  expect(save()).toBeDisabled()
  await userEvent.clear(grams)
  await userEvent.type(grams, '450')
  expect(save()).toBeEnabled()

  await userEvent.click(screen.getByRole('button', { name: 'Retirer Pâtes sèches' }))
  expect(save()).toBeDisabled()
  noNaN()
})

test("Annuler n'écrit rien", async () => {
  const onDone = vi.fn()
  render(<RecipeEditor recipe="new" onDone={onDone} />)
  await userEvent.type(screen.getByLabelText('Nom'), 'Bolognaise')
  await addIngredient('pâtes', /^Pâtes sèches/, '500')
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(onDone).toHaveBeenCalled()
  expect(await db.customFoods.count()).toBe(0)
})

test('valeurs incomplètes signalées', async () => {
  render(<RecipeEditor recipe={await stored('Bolo', [pates, sauce])} onDone={vi.fn()} />)
  expect(screen.getByText('Valeurs incomplètes, comptées 0 : « Sauce » (lipides).')).toBeInTheDocument()
})

test('la recette ne se propose pas comme son propre ingrédient', async () => {
  await stored('Bolognaise légère', [pates])
  render(<RecipeEditor recipe={await stored('Bolognaise', [pates])} onDone={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: '+ Ingrédient' }))
  await userEvent.type(await screen.findByLabelText('Rechercher un aliment'), 'bolognaise')
  expect(await screen.findByRole('button', { name: /^Bolognaise légère/ })).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /^Bolognaise/ })).toHaveLength(1)
})

test('double toucher sur Enregistrer : une seule recette', async () => {
  render(<RecipeEditor recipe="new" onDone={vi.fn()} />)
  await userEvent.type(screen.getByLabelText('Nom'), 'Bolognaise')
  await addIngredient('pâtes', /^Pâtes sèches/, '500')
  await userEvent.dblClick(save())
  await vi.waitFor(async () => expect(await listRecipes()).toHaveLength(1))
  await new Promise((r) => setTimeout(r, 50))
  expect(await listRecipes()).toHaveLength(1)
})

test('supprimer avec confirmation', async () => {
  const onDone = vi.fn()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const recipe = await stored('Bolognaise', [pates])
  render(<RecipeEditor recipe={recipe} onDone={onDone} />)
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer la recette' }))
  expect(confirm).toHaveBeenCalledWith('Supprimer « Bolognaise » ? Tes repas déjà notés ne changent pas.')
  expect(await db.customFoods.count()).toBe(1)
  expect(onDone).not.toHaveBeenCalled()
  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer la recette' }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  expect(await db.customFoods.count()).toBe(0)
})

test('enregistrer deux fois, formulaire encore ouvert : une seule recette', async () => {
  const onDone = vi.fn()
  render(<RecipeEditor recipe="new" onDone={onDone} />)
  await userEvent.type(screen.getByLabelText('Nom'), 'Bolognaise')
  await addIngredient('pâtes', /^Pâtes sèches/, '500')
  await userEvent.click(save())
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  await new Promise((r) => setTimeout(r, 450))
  await userEvent.click(save())
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(2))
  expect(await listRecipes()).toHaveLength(1)
})

test("une part de moins de 1 g est refusée (poids cuit tapé en kg)", async () => {
  render(<RecipeEditor recipe={await stored('Bolo', [pates])} onDone={vi.fn()} />)
  await userEvent.type(screen.getByLabelText('Poids une fois cuit (g, facultatif)'), '2,1')
  await userEvent.type(screen.getByLabelText('Nombre de parts (facultatif)'), '6')
  expect(save()).toBeDisabled()
  expect(screen.getByText('Une part ferait moins de 1 g : vérifie le poids une fois cuit, en grammes.')).toBeInTheDocument()
  expect(screen.queryByText(/^Par part/)).toBeNull()
  await userEvent.clear(screen.getByLabelText('Poids une fois cuit (g, facultatif)'))
  await userEvent.type(screen.getByLabelText('Poids une fois cuit (g, facultatif)'), '2100')
  expect(save()).toBeEnabled()
})

test('résumé : fibres pour 100 g quand les ingrédients en ont, rien sinon', async () => {
  const flocons: SavedMealItem = { foodRef: 'ciqual:9', foodName: 'Flocons', grams: 100, per100: { kcal: 370, protein: 13, carbs: 60, fat: 7, fiber: 9 } }
  const lait: SavedMealItem = { foodRef: 'ciqual:8', foodName: 'Lait', grams: 200, per100: { kcal: 46, protein: 3.3, carbs: 4.8, fat: 1.6, fiber: 0 } }
  const { unmount } = render(<RecipeEditor recipe={await stored('Porridge', [flocons, lait])} onDone={vi.fn()} />)
  expect(screen.getByText(/^Pour 100 g : .* g lip\. · 3 g fibres$/)).toBeInTheDocument()
  unmount()
  render(<RecipeEditor recipe={await stored('Bolo', [pates])} onDone={vi.fn()} />)
  expect(screen.getByText(/^Pour 100 g : .* g lip\.$/)).toBeInTheDocument()
})

test('retirer un ingrédient garde les autres lignes en place : un double toucher ne retire pas le suivant', async () => {
  render(<RecipeEditor recipe={await stored('Bolognaise', [pates, sauce])} onDone={() => {}} />)
  const remove = screen.getByRole('button', { name: 'Retirer Sauce' })
  await userEvent.click(screen.getByRole('button', { name: 'Retirer Pâtes sèches' }))
  expect(screen.queryByRole('button', { name: 'Retirer Pâtes sèches' })).toBeNull()
  // C'est toujours le bouton de la sauce, pas celui des pâtes repris pour elle : la garde des doubles touchers s'y fie.
  expect(screen.getByRole('button', { name: 'Retirer Sauce' })).toBe(remove)
  expect(screen.getByLabelText('Grammes de Sauce')).toHaveValue('300')
})

test('double toucher sur ✕ avec deux ingrédients du même nom : un seul est retiré', async () => {
  const recipe = await stored('Crêpes', [{ ...pates, foodName: 'Farine', grams: 100 }, { ...pates, foodName: 'Farine', grams: 50 }, sauce])
  render(<RecipeEditor recipe={recipe} onDone={() => {}} />)
  await userEvent.click(screen.getAllByRole('button', { name: 'Retirer Farine' })[0])
  await userEvent.click(screen.getAllByRole('button', { name: 'Retirer Farine' })[0])
  expect(screen.getByLabelText('Grammes de Farine')).toHaveValue('50')
  expect(screen.getByLabelText('Grammes de Sauce')).toBeInTheDocument()
})
