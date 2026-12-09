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
  expect(await screen.findByText('Déficit du jour : 900 kcal')).toBeInTheDocument()
})

test('surplus positif affiché avec son signe', async () => {
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Gros plat', per100: { kcal: 3350, protein: 100, carbs: 200, fat: 50 }, source: 'ciqual' }, 100)
  await setExpenditure('2026-11-20', 3050)
  render(<TodayPage />)
  expect(await screen.findByText('Surplus du jour : +300 kcal')).toBeInTheDocument()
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

const fullProfile = {
  id: 'me' as const, sex: 'male' as const, birthDate: '2000-01-01', heightCm: 180, activity: 'moderate' as const, surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
  targets: { kcal: 3050, protein: 150, carbs: 380, fat: 85 }, manualTargets: false,
}

test('en-tête : uniquement la date complète', () => {
  render(<TodayPage />)
  expect(screen.getByRole('heading', { level: 1, name: 'vendredi 20 novembre 2026' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: "Aujourd'hui" })).toBeNull()
})

test('quatre anneaux de progression, reste et valeurs', async () => {
  await db.profile.put(fullProfile)
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Journée', per100: { kcal: 2140, protein: 128, carbs: 270, fat: 58 }, source: 'ciqual' }, 100)
  render(<TodayPage />)
  expect(await screen.findByRole('img', { name: 'Calories : 70 %' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Protéines : 85 %' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Glucides : 71 %' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Lipides : 68 %' })).toBeInTheDocument()
  expect(screen.getByText(/^2\s140\/3\s050$/)).toBeInTheDocument()
  expect(screen.getByText('128/150 g')).toBeInTheDocument()
  expect(screen.getByText('Reste')).toBeInTheDocument()
  expect(screen.getByText('910')).toBeInTheDocument()
})

test('cible dépassée : on affiche le dépassement', async () => {
  await db.profile.put(fullProfile)
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Festin', per100: { kcal: 3170, protein: 150, carbs: 380, fat: 85 }, source: 'ciqual' }, 100)
  render(<TodayPage />)
  expect(await screen.findByText('Dépassé')).toBeInTheDocument()
  expect(screen.getByText('+120')).toBeInTheDocument()
})

test("la dépense tapée un jour ne s'affiche pas sur le jour suivant", async () => {
  render(<TodayPage />)
  await userEvent.type(screen.getByLabelText('Dépense totale du jour (kcal)'), '3000')
  await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
  await vi.waitFor(() => expect(location.hash).toBe('#/aujourdhui?d=2026-11-21'))
  await vi.waitFor(async () => expect((await db.expenditures.get('2026-11-20'))?.kcal).toBe(3000))
  await vi.waitFor(() => expect(screen.getByLabelText('Dépense totale du jour (kcal)')).toHaveValue(''))
  expect(await db.expenditures.get('2026-11-21')).toBeUndefined()
})
