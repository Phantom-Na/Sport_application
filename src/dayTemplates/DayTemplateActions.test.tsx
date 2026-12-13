import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TodayScreen } from '../app/TodayScreen'
import { db } from '../db/db'
import type { SavedMealItem } from '../db/types'
import { resetCiqualCache } from '../foods/foodsRepo'
import { addEntry, createMeal } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import { listDayTemplates } from './dayTemplatesRepo'

const D = '2026-12-10'
const avoine: SavedMealItem = { foodRef: 'ciqual:1', foodName: "Flocons d'avoine", grams: 80, per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 } }
const whey: SavedMealItem = { foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } }
const prise = {
  id: 't1',
  name: 'Prise de masse',
  meals: [
    { name: 'Petit-déjeuner', time: '07:30', items: [avoine] },
    { name: 'Collation', time: '10:00', items: [whey] },
  ],
}
const asFood = (i: SavedMealItem) => ({ ref: i.foodRef, name: i.foodName, per100: i.per100, source: 'ciqual' as const })

async function dayWithFood() {
  const meal = await createMeal(D, 'Déjeuner', '12:30')
  await addEntry(meal, asFood(avoine), 100)
}

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [] }) }))
  location.hash = `#/aujourdhui?d=${D}`
})

test('sans journée type ni aliment : aucun des deux boutons', async () => {
  render(<TodayScreen />)
  expect(await screen.findByRole('button', { name: '+ Nouveau repas' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remettre une journée type' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Enregistrer cette journée' })).toBeNull()
})

test("Enregistrer cette journée : demande le nom, puis l'enregistre ; nom existant → remplacement confirmé", async () => {
  await dayWithFood()
  const prompt = vi.spyOn(window, 'prompt').mockReturnValue('Jour de muscu')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<TodayScreen />)
  await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer cette journée' }))
  expect(prompt).toHaveBeenCalledWith('Nom de la journée type', 'Journée type')
  await vi.waitFor(async () => expect((await listDayTemplates()).map((t) => t.name)).toEqual(['Jour de muscu']))
  expect(await screen.findByRole('status')).toHaveTextContent('« Jour de muscu » enregistrée dans tes journées types.')
  expect(confirm).not.toHaveBeenCalled()
  const [{ id }] = await listDayTemplates()

  prompt.mockReturnValue('jour de MUSCU')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer cette journée' }))
  expect(confirm).toHaveBeenCalledWith('Remplacer « Jour de muscu » par cette journée ?')
  expect((await listDayTemplates()).map((t) => t.name)).toEqual(['Jour de muscu'])

  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer cette journée' }))
  await vi.waitFor(async () => expect(await listDayTemplates()).toEqual([expect.objectContaining({ id, name: 'jour de MUSCU' })]))

  prompt.mockReturnValue(null)
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer cette journée' }))
  prompt.mockReturnValue('   ')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer cette journée' }))
  expect(await listDayTemplates()).toHaveLength(1)
})

test('Remettre une journée type sur un jour vide : sans confirmation, les repas apparaissent', async () => {
  await db.dayTemplates.put(prise)
  const confirm = vi.spyOn(window, 'confirm')
  render(<TodayScreen />)
  expect(screen.queryByRole('button', { name: 'Enregistrer cette journée' })).toBeNull()
  await userEvent.click(await screen.findByRole('button', { name: 'Remettre une journée type' }))
  const pick = screen.getByRole('button', { name: /^Prise de masse/ })
  expect(pick).toHaveTextContent(/2 repas · 414 kcal · 34 g prot\.$/)
  await userEvent.click(pick)
  expect(await screen.findByRole('heading', { name: /Petit-déjeuner/ })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Collation/ })).toBeInTheDocument()
  expect(confirm).not.toHaveBeenCalled()
  expect(await db.entries.count()).toBe(2)
  expect(screen.queryByRole('button', { name: /^Prise de masse/ })).toBeNull()
})

test("jour avec des aliments : confirmation d'abord ; refus → rien", async () => {
  await db.dayTemplates.put(prise)
  await dayWithFood()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<TodayScreen />)
  await userEvent.click(await screen.findByRole('button', { name: 'Remettre une journée type' }))
  await userEvent.click(screen.getByRole('button', { name: /^Prise de masse/ }))
  expect(confirm).toHaveBeenCalledWith("Ta journée a déjà des aliments : ceux de « Prise de masse » s'y ajoutent. Continuer ?")
  expect(await db.entries.count()).toBe(1)
  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: /^Prise de masse/ }))
  await vi.waitFor(async () => expect(await db.entries.count()).toBe(3))
})

test('double toucher sur une journée type : appliquée une seule fois', async () => {
  await db.dayTemplates.put(prise)
  render(<TodayScreen />)
  await userEvent.click(await screen.findByRole('button', { name: 'Remettre une journée type' }))
  await userEvent.dblClick(screen.getByRole('button', { name: /^Prise de masse/ }))
  await screen.findByRole('heading', { name: /Petit-déjeuner/ })
  await new Promise((r) => setTimeout(r, 50))
  expect(await db.entries.count()).toBe(2)
  expect(await db.meals.count()).toBe(2)
})
