import { render, screen } from '@testing-library/react'
import { db } from '../db/db'
import type { Nutrients } from '../db/types'
import { resetDb } from '../test/resetDb'
import { saveSupplement, listSupplements, takeSupplement } from '../supplements/supplementsRepo'
import { DayDetailPage } from './DayDetailPage'
import { addEntry, createMeal } from './journalRepo'

const DATE = '2026-11-20'
const man = {
  id: 'me' as const, sex: 'male' as const, birthDate: '2000-01-01', heightCm: 180, activity: 'moderate' as const,
  surplusKcal: 300, proteinGPerKg: 2, fatPct: 25, targets: null, manualTargets: false,
}
const full: Nutrients = {
  kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 2, sugars: 64, salt: 4.2,
  micros: { calcium: 100, iron: 5.5, magnesium: 50, potassium: 300, zinc: 1, vitD: null, vitC: 10, vitB12: 0.5 },
}

async function eat(per100: Nutrients, grams = 100, name = 'Plat') {
  const mealId = (await db.meals.where('date').equals(DATE).first())?.id ?? (await createMeal(DATE, 'Midi', '12:00'))
  await addEntry(mealId, { ref: 'ciqual:1', name, per100, source: 'ciqual' }, grams)
}
const row = async (label: string) => (await screen.findByText(label, { selector: '.detail-name' })).closest('li')!

beforeEach(resetDb)

test('profil homme : quantité, repère, pourcentage ; « non renseigné » sans valeur ; pied de page', async () => {
  await db.profile.put(man)
  await eat(full)
  render(<DayDetailPage date={DATE} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Détail du jour' })).toBeInTheDocument()
  expect(await screen.findByText('vendredi 20 novembre 2026')).toBeInTheDocument()
  expect(await row('Fer')).toHaveTextContent('5,5 / 11 mg')
  expect(await row('Fer')).toHaveTextContent('50 %')
  expect(await row('Vitamine D')).toHaveTextContent('non renseigné')
  expect(await row('Fibres')).toHaveTextContent('2 / 30 g')
  expect(await row('Sucres')).toHaveTextContent(/^Sucres64 g$/)
  expect(await row('Sel')).toHaveTextContent('4,2 g')
  expect(await row('Sel')).toHaveTextContent('repère : 5 g au plus')
  expect(screen.queryByText(/certains aliments n'ont pas cette valeur/)).toBeNull()
  expect(screen.getByText('Repères ANSES 2021 pour un homme de ton âge. Hors gélules de vitamines et minéraux.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui?d=2026-11-20')
})

test('un aliment sans la valeur : astérisque et note', async () => {
  await db.profile.put(man)
  await eat(full)
  await eat({ kcal: 50, protein: 1, carbs: 1, fat: 1 }, 100, 'Vieux plat')
  render(<DayDetailPage date={DATE} />)
  expect(await row('Fer*')).toHaveTextContent('5,5 / 11 mg')
  expect(screen.getByText("* certains aliments n'ont pas cette valeur : comptés 0.")).toBeInTheDocument()
})

test('valeur partielle d’une recette : astérisque', async () => {
  await db.profile.put(man)
  await eat({ ...full, partial: ['iron'] })
  render(<DayDetailPage date={DATE} />)
  expect(await row('Fer*')).toBeInTheDocument()
  expect(await row('Calcium')).toBeInTheDocument()
})

test('complément coché relié à un aliment : compté', async () => {
  await db.profile.put({ ...man, sex: 'female' })
  await saveSupplement({ name: 'Jus', food: { foodRef: 'custom:j', foodName: 'Jus', grams: 50, per100: { kcal: 40, protein: 0, carbs: 10, fat: 0, micros: { vitC: 100 } } } })
  await takeSupplement(DATE, (await listSupplements())[0])
  render(<DayDetailPage date={DATE} />)
  expect(await row('Vitamine C')).toHaveTextContent('50 / 110 mg')
  expect(await row('Vitamine C')).toHaveTextContent('45 %')
  expect(screen.getByText('Repères ANSES 2021 pour une femme de ton âge. Hors gélules de vitamines et minéraux.')).toBeInTheDocument()
})

test('sans profil : quantités sans pourcentage, invitation à le renseigner', async () => {
  await eat(full)
  render(<DayDetailPage date={DATE} />)
  expect(await row('Fer')).toHaveTextContent(/^Fer5,5 mg$/)
  expect(screen.getByText('Renseigne ton profil pour voir les repères.')).toBeInTheDocument()
  expect(await row('Fibres')).toHaveTextContent('2 / 30 g')
})

test('au-delà de 100 % : barre pleine, pourcentage affiché', async () => {
  await db.profile.put(man)
  await eat({ ...full, micros: { ...full.micros, vitC: 165 } })
  render(<DayDetailPage date={DATE} />)
  const vitC = await row('Vitamine C')
  expect(vitC).toHaveTextContent('165 / 110 mg')
  expect(vitC).toHaveTextContent('150 %')
  expect(vitC.querySelector('.bar-fill')).toHaveStyle({ width: '100%' })
})

test('jour vide', async () => {
  await db.profile.put(man)
  render(<DayDetailPage date={DATE} />)
  expect(await screen.findByText('Rien de noté ce jour-là.')).toBeInTheDocument()
  expect(screen.queryByText('Fer')).toBeNull()
})
