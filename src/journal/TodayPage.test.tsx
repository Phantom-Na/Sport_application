import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addEntry, createMeal, setExpenditure } from './journalRepo'
import { TodayPage } from './TodayPage'

beforeEach(async () => {
  await resetDb()
  location.hash = '#/aujourdhui?d=2026-11-20'
})

test('nouveau repas avec suggestion', async () => {
  render(<TodayPage />)
  await userEvent.click(screen.getByRole('button', { name: '+ Nouveau repas' }))
  await userEvent.click(screen.getByRole('button', { name: 'Collation' }))
  expect(await screen.findByRole('heading', { name: /Collation/ })).toBeInTheDocument()
  expect((await db.meals.toArray())[0]).toMatchObject({ date: '2026-11-20', name: 'Collation', time: '12:00' })
})

test('nouveau repas avec un nom libre', async () => {
  render(<TodayPage />)
  await userEvent.click(screen.getByRole('button', { name: '+ Nouveau repas' }))
  await userEvent.type(screen.getByLabelText('Nom du repas'), 'Post-training')
  await userEvent.click(screen.getByRole('button', { name: 'Créer le repas' }))
  expect(await screen.findByRole('heading', { name: /Post-training/ })).toBeInTheDocument()
})

test('surplus affiché', async () => {
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Gros plat', per100: { kcal: 2150, protein: 100, carbs: 200, fat: 50 }, source: 'ciqual' }, 100)
  await setExpenditure('2026-11-20', 3050)
  render(<TodayPage />)
  expect(await screen.findByText('Surplus du jour : −900 kcal')).toBeInTheDocument()
})

test('saisie de la dépense', async () => {
  render(<TodayPage />)
  const input = screen.getByLabelText('Dépense totale du jour (kcal)')
  await userEvent.type(input, '3050')
  await userEvent.tab()
  await vi.waitFor(async () => expect((await db.expenditures.get('2026-11-20'))?.kcal).toBe(3050))
})

test('sans cible', async () => {
  render(<TodayPage />)
  expect(await screen.findByText('Définis ta cible dans Réglages → Profil et cibles')).toBeInTheDocument()
})

test('totaux du repas et ligne affichés', async () => {
  const mealId = await createMeal('2026-11-20', 'Petit-déjeuner', '07:30')
  await addEntry(mealId, { ref: 'ciqual:1', name: "Flocons d'avoine", per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 }, source: 'ciqual' }, 80)
  render(<TodayPage />)
  const card = (await screen.findByRole('heading', { name: /Petit-déjeuner/ })).closest('section')!
  expect(within(card).getByText(/300 kcal · 10 g prot\./)).toBeInTheDocument()
  expect(within(card).getByText("Flocons d'avoine")).toBeInTheDocument()
})

test('supprimer un repas avec lignes demande confirmation', async () => {
  const mealId = await createMeal('2026-11-20', 'Dîner', '20:00')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Riz', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }, source: 'ciqual' }, 200)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<TodayPage />)
  await userEvent.click(await screen.findByRole('button', { name: 'Options du repas Dîner' }))
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer le repas' }))
  expect(window.confirm).toHaveBeenCalled()
  await vi.waitFor(async () => expect(await db.meals.count()).toBe(0))
})

test('choisir une date ouvre ce jour', async () => {
  const { fireEvent } = await import('@testing-library/react')
  render(<TodayPage />)
  const picker = screen.getByLabelText('Choisir une date')
  expect(picker).toHaveValue('2026-11-20')
  fireEvent.change(picker, { target: { value: '2026-11-10' } })
  expect(location.hash).toBe('#/aujourdhui?d=2026-11-10')
})

test('effacer le champ date ne change pas de jour', async () => {
  const { fireEvent } = await import('@testing-library/react')
  render(<TodayPage />)
  fireEvent.change(screen.getByLabelText('Choisir une date'), { target: { value: '' } })
  expect(location.hash).toBe('#/aujourdhui?d=2026-11-20')
})
