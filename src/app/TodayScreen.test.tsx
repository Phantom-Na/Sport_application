import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetCiqualCache } from '../foods/foodsRepo'
import { addEntry, createMeal } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import { TodayScreen } from './TodayScreen'

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [[36018, 'Poulet, filet, sans peau, cuit', 157, 29.7, 0, 3.9]] }) }))
  location.hash = '#/aujourdhui?d=2026-11-20'
})

/** Ouvre la tuile d'un repas encore vide. */
async function openMeal(name: string): Promise<HTMLElement> {
  const toggle = await screen.findByRole('button', { name: `Ajouter au repas ${name}` })
  await userEvent.click(toggle)
  return toggle.closest('section')!
}

async function pickChicken(grams: string) {
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'poulet')
  await userEvent.click(await screen.findByRole('button', { name: /^Poulet, filet/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), grams)
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
}

test('plusieurs aliments d’affilée dans un repas vide : la feuille d’ajout reste ouverte', async () => {
  await createMeal('2026-11-20', 'Déjeuner', '12:45')
  render(<TodayScreen />)
  const card = await openMeal('Déjeuner')
  await userEvent.click(within(card).getByRole('button', { name: '+ Aliment' }))
  await pickChicken('150')
  await vi.waitFor(async () => expect(await db.entries.count()).toBe(1))
  await vi.waitFor(() => expect(card).not.toHaveClass('to-fill'))
  await pickChicken('80')
  await userEvent.click(screen.getByRole('button', { name: 'Terminé' }))
  expect(await within(card).findAllByText('Poulet, filet, sans peau, cuit')).toHaveLength(2)
})

test('« + » d’une tuile fermée ouvre directement l’ajout d’aliment', async () => {
  const id = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(id, { ref: 'ciqual:1', name: 'Riz', per100: { kcal: 130, protein: 3, carbs: 28, fat: 0 }, source: 'ciqual' }, 200)
  render(<TodayScreen />)
  await userEvent.click(await screen.findByRole('button', { name: 'Ajouter un aliment à Déjeuner' }))
  await pickChicken('150')
  await userEvent.click(screen.getByRole('button', { name: 'Terminé' }))
  expect((await db.entries.toArray()).map((e) => [e.mealId, e.foodName])).toEqual(expect.arrayContaining([[id, 'Riz'], [id, 'Poulet, filet, sans peau, cuit']]))
  expect(screen.getByRole('button', { name: 'Déjeuner' })).toHaveAttribute('aria-expanded', 'false')
})

test('« + Aliment » ajoute une ligne au repas', async () => {
  await createMeal('2026-11-20', 'Déjeuner', '12:45')
  render(<TodayScreen />)
  const card = await openMeal('Déjeuner')
  await userEvent.click(within(card).getByRole('button', { name: '+ Aliment' }))
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'poulet')
  await userEvent.click(await screen.findByRole('button', { name: /^Poulet, filet/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), '150')
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  await userEvent.click(screen.getByRole('button', { name: 'Terminé' }))
  expect(await within(card).findByText('Poulet, filet, sans peau, cuit')).toBeInTheDocument()
  const [entry] = await db.entries.toArray()
  expect(entry).toMatchObject({ grams: 150, foodRef: 'ciqual:36018' })
})

describe('double toucher', () => {
  const oats = { foodRef: 'ciqual:1' as const, foodName: "Flocons d'avoine", grams: 80, per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 } }

  test('sur une suggestion de nom → un seul repas', async () => {
    render(<TodayScreen />)
    await userEvent.click(await screen.findByRole('button', { name: '+ Nouveau repas' }))
    await userEvent.dblClick(screen.getByRole('button', { name: 'Déjeuner' }))
    await screen.findByRole('heading', { name: /Déjeuner/ })
    expect(await db.meals.count()).toBe(1)
  })

  test('sur un repas enregistré dans « Nouveau repas » → un seul repas', async () => {
    const { createSavedMeal } = await import('../savedMeals/savedMealsRepo')
    await createSavedMeal('Mon petit-déj', [oats])
    render(<TodayScreen />)
    await userEvent.click(await screen.findByRole('button', { name: '+ Nouveau repas' }))
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Mon petit-déj' }))
    await screen.findByRole('heading', { name: /Mon petit-déj/ })
    expect(await db.meals.count()).toBe(1)
    expect(await db.entries.count()).toBe(1)
  })

  test('sur un repas enregistré ajouté à un repas → lignes ajoutées une fois', async () => {
    const { createSavedMeal } = await import('../savedMeals/savedMealsRepo')
    await createSavedMeal('Mon petit-déj', [oats])
    await createMeal('2026-11-20', 'Déjeuner', '12:45')
    render(<TodayScreen />)
    const card = await openMeal('Déjeuner')
    await userEvent.click(within(card).getByRole('button', { name: '+ Repas enregistré' }))
    await userEvent.dblClick(within(card).getByRole('button', { name: 'Mon petit-déj' }))
    await within(card).findByText("Flocons d'avoine")
    expect(await db.entries.count()).toBe(1)
  })
})

test('un repas ajouté depuis les repas enregistrés est amené à l’écran, tuile fermée', async () => {
  const scrolled: Element[] = []
  Element.prototype.scrollIntoView = function () {
    scrolled.push(this)
  }
  try {
    const per100 = { kcal: 390, protein: 80, carbs: 6, fat: 5 }
    await db.savedMeals.put({ id: 's1', name: 'Petit-déj habituel', items: [{ foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100 }] })
    render(<TodayScreen />)
    await userEvent.click(await screen.findByRole('button', { name: '+ Nouveau repas' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Petit-déj habituel' }))
    await vi.waitFor(() => expect(scrolled).toHaveLength(1))
    const toggle = screen.getByRole('button', { name: 'Petit-déj habituel' })
    expect(scrolled).toEqual([toggle.closest('section')])
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  }
})
