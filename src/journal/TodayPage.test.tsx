import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addEntry, createMeal, setExpenditure } from './journalRepo'
import { TodayPage } from './TodayPage'
import { deleteSupplement, listSupplements, saveSupplement, takeSupplement } from '../supplements/supplementsRepo'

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

describe('carte Compléments du jour', () => {
  const wheyFood = { foodRef: 'custom:w' as const, foodName: 'Whey (Marque)', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }
  const checkboxNames = () => screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))

  test('cocher la whey fait bouger les anneaux et le Reste, sur un jour passé', async () => {
    await db.profile.put(fullProfile)
    await saveSupplement({ name: 'Whey', dose: '1 shaker', food: wheyFood })
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    render(<TodayPage />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Compléments du jour' })).toBeInTheDocument()
    expect(screen.getByText('0 / 2')).toBeInTheDocument()
    expect(checkboxNames()).toEqual(['Whey pris', 'Créatine pris'])
    expect(screen.getByText(/^3\s050$/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Whey pris' }))
    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Whey pris' })).toBeChecked()
    expect(screen.getByText('+117 kcal · 24 g prot.')).toBeInTheDocument()
    expect(await screen.findByText(/^2\s933$/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Protéines : 16 %' })).toBeInTheDocument()
    expect((await db.supplementIntakes.toArray()).map((i) => i.date)).toEqual(['2026-11-20'])
    await userEvent.click(screen.getByRole('checkbox', { name: 'Whey pris' }))
    expect(await screen.findByText('0 / 2')).toBeInTheDocument()
    expect(await screen.findByText(/^3\s050$/)).toBeInTheDocument()
    expect(await db.supplementIntakes.count()).toBe(0)
  })

  test('ligne cochée figée : renommer après la coche ne change pas la ligne', async () => {
    const id = await saveSupplement({ name: 'Whey', food: wheyFood })
    await takeSupplement('2026-11-20', (await listSupplements())[0])
    await saveSupplement({ id, name: 'Whey isolat', food: { ...wheyFood, grams: 50 } })
    render(<TodayPage />)
    expect(await screen.findByRole('checkbox', { name: 'Whey pris' })).toBeChecked()
    expect(screen.getByText('+117 kcal · 24 g prot.')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Whey isolat pris' })).toBeNull()
  })

  test('complément supprimé : sa ligne reste cochée à la fin, décocher la fait disparaître', async () => {
    const wheyId = await saveSupplement({ name: 'Whey', food: wheyFood })
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    await takeSupplement('2026-11-20', (await listSupplements())[0])
    await deleteSupplement(wheyId)
    render(<TodayPage />)
    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    expect(checkboxNames()).toEqual(['Créatine pris', 'Whey pris'])
    expect(screen.getByRole('checkbox', { name: 'Whey pris' })).toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Whey pris' }))
    expect(await screen.findByText('0 / 1')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Whey pris' })).toBeNull()
  })

  test('aucun complément et aucune prise : pas de carte', async () => {
    render(<TodayPage />)
    await screen.findByRole('button', { name: '+ Nouveau repas' })
    await db.meals.count()
    expect(screen.queryByRole('heading', { name: 'Compléments du jour' })).toBeNull()
  })

  test('prise reliée aux protéines inconnues : astérisque affiché', async () => {
    await saveSupplement({ name: 'Gainer', food: { foodRef: 'custom:g', foodName: 'Gainer maison', grams: 100, per100: { kcal: 300, protein: null, carbs: null, fat: null } } })
    render(<TodayPage />)
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Gainer pris' }))
    expect(await screen.findByText('+300 kcal')).toBeInTheDocument()
    expect(await screen.findByText('* certaines valeurs non renseignées sont comptées 0')).toBeInTheDocument()
  })
})

describe('fibres, eau et détail du jour', () => {
  const food = (per100: { kcal: number; protein: number; carbs: number; fat: number; fiber?: number }) => ({ ref: 'ciqual:1' as const, name: 'Plat', per100, source: 'ciqual' as const })
  const fibres = () => screen.getByText(/^Fibres /, { selector: '.fiber-line' })

  test('fibres du jour face à 30 g', async () => {
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 9 }), 200)
    render(<TodayPage />)
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres 18 \/ 30 g$/))
    expect(screen.queryByText('* certaines valeurs non renseignées sont comptées 0')).toBeNull()
  })

  test('un aliment sans fibres : astérisque et note', async () => {
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 9 }), 200)
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1 }), 100)
    render(<TodayPage />)
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres 18 \/ 30 g\*$/))
    expect(screen.getByText('* certaines valeurs non renseignées sont comptées 0')).toBeInTheDocument()
  })

  test('aucun aliment avec des fibres : non renseignées ; jour vide : 0', async () => {
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1 }), 100)
    render(<TodayPage />)
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres non renseignées$/))
    await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres 0 \/ 30 g$/))
  })

  test('carte Eau avant les compléments, lien vers le détail du jour', async () => {
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    render(<TodayPage />)
    const water = await screen.findByRole('heading', { level: 2, name: 'Eau' })
    const supps = await screen.findByRole('heading', { level: 2, name: 'Compléments du jour' })
    expect(water.compareDocumentPosition(supps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Détail du jour ›' })).toHaveAttribute('href', '#/aujourdhui/detail?d=2026-11-20')
  })

  test('changer de jour : eau et fibres de ce jour-là', async () => {
    await db.water.put({ date: '2026-11-20', ml: 500 })
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 9 }), 100)
    render(<TodayPage />)
    await vi.waitFor(() => expect(screen.getByTestId('water-amount')).toHaveTextContent('0,5 / 2,5 L'))
    await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
    await vi.waitFor(() => expect(screen.getByTestId('water-amount')).toHaveTextContent('0 / 2,5 L'))
    expect(fibres()).toHaveTextContent(/^Fibres 0 \/ 30 g$/)
    await userEvent.click(screen.getByRole('button', { name: '+ 25 cl' }))
    await vi.waitFor(async () => expect((await db.water.get('2026-11-21'))?.ml).toBe(250))
    expect((await db.water.get('2026-11-20'))?.ml).toBe(500)
  })
})
