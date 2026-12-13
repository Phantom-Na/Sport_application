import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { SavedMealItem } from '../db/types'
import { resetDb } from '../test/resetDb'
import { DayTemplatesSection } from './DayTemplatesSection'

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
const profile = {
  id: 'me' as const, sex: 'male' as const, birthDate: '2000-01-01', heightCm: 180, activity: 'moderate' as const, surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
  targets: { kcal: 3050, protein: 150, carbs: 380, fat: 85 }, manualTargets: false,
}
const card = async (name: string) => (await screen.findByRole('heading', { level: 3, name })).closest('section')!

beforeEach(async () => {
  await resetDb()
  vi.restoreAllMocks()
})

test('liste avec repas, total hors compléments et cible', async () => {
  await db.profile.put(profile)
  await db.dayTemplates.put(prise)
  render(<DayTemplatesSection />)
  expect(screen.getByRole('heading', { level: 2, name: 'Journées types' })).toBeInTheDocument()
  const c = await card('Prise de masse')
  expect(within(c).getByText('Petit-déjeuner, Collation')).toBeInTheDocument()
  expect(within(c).getByText('414 kcal · 34 g prot. (hors compléments)')).toBeInTheDocument()
  expect(await within(c).findByText(/^cible 3\s050 kcal · 150 g prot\.$/)).toBeInTheDocument()
})

test('sans cible : pas de ligne cible', async () => {
  await db.dayTemplates.put(prise)
  render(<DayTemplatesSection />)
  const c = await card('Prise de masse')
  expect(within(c).getByText('414 kcal · 34 g prot. (hors compléments)')).toBeInTheDocument()
  expect(within(c).queryByText(/^cible/)).toBeNull()
})

test('renommer et supprimer', async () => {
  await db.dayTemplates.put(prise)
  const prompt = vi.spyOn(window, 'prompt').mockReturnValue('Jour de repos')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<DayTemplatesSection />)
  await userEvent.click(within(await card('Prise de masse')).getByRole('button', { name: 'Renommer' }))
  expect(prompt).toHaveBeenCalledWith('Nouveau nom', 'Prise de masse')
  const c = await card('Jour de repos')
  expect((await db.dayTemplates.get('t1'))?.name).toBe('Jour de repos')
  await userEvent.click(within(c).getByRole('button', { name: 'Supprimer' }))
  expect(confirm).toHaveBeenCalledWith('Supprimer « Jour de repos » ? Les jours déjà notés ne changent pas.')
  expect(await db.dayTemplates.count()).toBe(1)
  confirm.mockReturnValue(true)
  await userEvent.click(within(c).getByRole('button', { name: 'Supprimer' }))
  await vi.waitFor(async () => expect(await db.dayTemplates.count()).toBe(0))
})

test('vide : la phrase', async () => {
  render(<DayTemplatesSection />)
  expect(await screen.findByText("Enregistre une journée depuis Aujourd'hui pour la remettre en un toucher.")).toBeInTheDocument()
})
