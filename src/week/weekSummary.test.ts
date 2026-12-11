import type { Food } from '../foods/types'
import { addEntry, createMeal } from '../journal/journalRepo'
import type { NutrientTotals } from '../nutrition/nutrients'
import { resetDb } from '../test/resetDb'
import { listSupplements, saveSupplement, takeSupplement } from '../supplements/supplementsRepo'
import { buildWeek, loadWeek } from './weekSummary'

const t = (kcal: number, protein: number): NutrientTotals => ({ kcal, protein, carbs: 0, fat: 0, incomplete: false })

test('buildWeek : 7 jours du 2026-11-27 au 2026-12-03, ordre croissant', () => {
  const week = buildWeek('2026-12-03', new Map())
  expect(week.map((d) => d.date)).toEqual(['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'])
})

test('buildWeek : jour sans entrée → logged false, kcal 0', () => {
  const week = buildWeek('2026-12-03', new Map([['2026-12-01', t(2800, 150)]]))
  expect(week[4]).toEqual({ date: '2026-12-01', kcal: 2800, protein: 150, logged: true })
  expect(week[5]).toEqual({ date: '2026-12-02', kcal: 0, protein: 0, logged: false })
})

describe('loadWeek', () => {
  beforeEach(resetDb)
  const rice: Food = { ref: 'ciqual:9', name: 'Riz', per100: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 }, source: 'ciqual' }

  test('totaux par jour ; repas vide = non noté', async () => {
    await addEntry(await createMeal('2026-11-30', 'Déjeuner', '12:00'), rice, 200)
    await createMeal('2026-12-02', 'Dîner', '20:00')
    const week = await loadWeek('2026-12-03')
    expect(week[3]).toEqual({ date: '2026-11-30', kcal: 260, protein: 5, logged: true })
    expect(week[5].logged).toBe(false)
  })

  test('une prise reliée rend le jour noté, une créatine seule non', async () => {
    await saveSupplement({ name: 'Whey', food: { foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } } })
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    const [wheySup, crea] = await listSupplements()
    await takeSupplement('2026-12-01', wheySup)
    await takeSupplement('2026-12-02', crea)
    const week = await loadWeek('2026-12-03')
    expect(week[4]).toEqual({ date: '2026-12-01', kcal: 117, protein: 24, logged: true })
    expect(week[5]).toEqual({ date: '2026-12-02', kcal: 0, protein: 0, logged: false })
  })
})
