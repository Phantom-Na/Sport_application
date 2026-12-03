import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetCiqualCache } from '../foods/foodsRepo'
import { createMeal } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import { TodayScreen } from './TodayScreen'

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [[36018, 'Poulet, filet, sans peau, cuit', 157, 29.7, 0, 3.9]] }) }))
  location.hash = '#/aujourdhui?d=2026-11-20'
})

test('« + Aliment » ajoute une ligne au repas', async () => {
  await createMeal('2026-11-20', 'Déjeuner', '12:45')
  render(<TodayScreen />)
  const card = (await screen.findByRole('heading', { name: /Déjeuner/ })).closest('section')!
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
