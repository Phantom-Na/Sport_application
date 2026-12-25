import { render, screen } from '@testing-library/react'
import { db } from '../db/db'
import type { Food } from '../foods/types'
import { addEntry, createMeal } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import { WeekPage } from './WeekPage'

const rice: Food = { ref: 'ciqual:9', name: 'Riz', per100: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 }, source: 'ciqual' }

beforeEach(resetDb)

test('une ligne par jour, « non noté » pour un jour vide, lien vers le jour', async () => {
  await addEntry(await createMeal('2026-11-30', 'Déjeuner', '12:00'), rice, 200)
  render(<WeekPage endDate="2026-12-03" />)
  const monday = await screen.findByRole('link', { name: /^lun\. 30/ })
  expect(monday).toHaveAttribute('href', '#/aujourdhui?d=2026-11-30')
  expect(monday).toHaveTextContent('260 kcal')
  expect(screen.getByRole('link', { name: /^mar\. 1/ })).toHaveTextContent('non noté')
  expect(screen.getAllByRole('link', { name: /^(lun|mar|mer|jeu|ven|sam|dim)\. / })).toHaveLength(7)
})

test('avec cibles : kcal et protéines rapportées à la cible', async () => {
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2000-01-01', heightCm: 180, activity: 'moderate', surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
    targets: { kcal: 3000, protein: 150, carbs: 380, fat: 83 }, manualTargets: false,
  })
  await addEntry(await createMeal('2026-11-30', 'Déjeuner', '12:00'), rice, 200)
  render(<WeekPage endDate="2026-12-03" />)
  const monday = await screen.findByRole('link', { name: /^lun\. 30/ })
  await vi.waitFor(() => expect(monday).toHaveTextContent('260 / 3 000 kcal'))
  expect(monday).toHaveTextContent('P 5 / 150 g')
})

test('retour vers le jour affiché et roue des réglages', async () => {
  render(<WeekPage endDate="2026-12-03" />)
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui?d=2026-12-03')
  expect(screen.getByRole('link', { name: 'Réglages' })).toHaveAttribute(
    'href',
    `#/reglages?retour=${encodeURIComponent('/aujourdhui/semaine?d=2026-12-03')}`,
  )
})

test('aujourd’hui s’ouvre sans date dans l’adresse : l’appli laissée ouverte la nuit montre le nouveau jour', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 3, 21), toFake: ['Date'] })
  render(<WeekPage endDate="2026-12-03" />)
  expect(await screen.findByRole('link', { name: /^jeu\. 3/ })).toHaveAttribute('href', '#/aujourdhui')
  expect(screen.getByRole('link', { name: /^mer\. 2/ })).toHaveAttribute('href', '#/aujourdhui?d=2026-12-02')
  vi.useRealTimers()
})
