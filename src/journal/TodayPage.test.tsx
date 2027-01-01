import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addEntry, createMeal, setExpenditure } from './journalRepo'
import { TodayPage } from './TodayPage'
import { deleteSupplement, listSupplements, saveSupplement, takeSupplement } from '../supplements/supplementsRepo'

/** L'heure qu'il est ; par défaut deux semaines après le jour affiché (2026-11-20). */
const setNow = (d: Date) => vi.useFakeTimers({ now: d, toFake: ['Date'] })

beforeEach(async () => {
  await resetDb()
  location.hash = '#/aujourdhui?d=2026-11-20'
  setNow(new Date(2026, 11, 4, 10))
})
afterEach(() => vi.useRealTimers())

/** Ouvre la tuile du haut : fibres, dépense, bilan, liens. */
const openDay = async () => userEvent.click(await screen.findByRole('button', { name: 'Détails de la journée' }))
const mealTile = async (name: string) => (await screen.findByRole('heading', { name })).closest('section')!
const row = (tile: HTMLElement) => tile.closest('li')!

test('nouveau repas avec suggestion', async () => {
  render(<TodayPage />)
  await userEvent.click(screen.getByRole('button', { name: '+ Nouveau repas' }))
  await userEvent.click(screen.getByRole('button', { name: 'Collation' }))
  const tile = await mealTile('Collation')
  expect(within(tile).getByRole('button', { name: 'Collation' })).toHaveAttribute('aria-expanded', 'true')
  expect((await db.meals.toArray())[0]).toMatchObject({ date: '2026-11-20', name: 'Collation', time: '12:00' })
})

test('nouveau repas avec un nom libre', async () => {
  render(<TodayPage />)
  await userEvent.click(screen.getByRole('button', { name: '+ Nouveau repas' }))
  await userEvent.type(screen.getByLabelText('Nom du repas'), 'Post-training')
  await userEvent.click(screen.getByRole('button', { name: 'Créer le repas' }))
  expect(await mealTile('Post-training')).toBeInTheDocument()
})

test('surplus affiché', async () => {
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Gros plat', per100: { kcal: 2150, protein: 100, carbs: 200, fat: 50 }, source: 'ciqual' }, 100)
  await setExpenditure('2026-11-20', 3050)
  render(<TodayPage />)
  await openDay()
  expect(await screen.findByText('Déficit du jour : 900 kcal')).toBeInTheDocument()
})

test('surplus positif affiché avec son signe', async () => {
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Gros plat', per100: { kcal: 3350, protein: 100, carbs: 200, fat: 50 }, source: 'ciqual' }, 100)
  await setExpenditure('2026-11-20', 3050)
  render(<TodayPage />)
  await openDay()
  expect(await screen.findByText('Surplus du jour : +300 kcal')).toBeInTheDocument()
})

test('saisie de la dépense', async () => {
  render(<TodayPage />)
  await openDay()
  const input = screen.getByLabelText('Dépense totale du jour (kcal)')
  await userEvent.type(input, '3050')
  await userEvent.tab()
  await vi.waitFor(async () => expect((await db.expenditures.get('2026-11-20'))?.kcal).toBe(3050))
})

test('sans cible : le lien vers le profil, et la tuile s’ouvre quand même', async () => {
  render(<TodayPage />)
  expect(await screen.findByText('Définis ta cible dans Réglages → Profil et cibles')).toBeInTheDocument()
  expect(screen.queryByLabelText('Dépense totale du jour (kcal)')).toBeNull()
  await openDay()
  expect(screen.getByLabelText('Dépense totale du jour (kcal)')).toBeInTheDocument()
  expect(screen.getByText('Fibres 0 / 30 g')).toBeInTheDocument()
})

test('totaux du repas et ligne affichés', async () => {
  const mealId = await createMeal('2026-11-20', 'Petit-déjeuner', '07:30')
  await addEntry(mealId, { ref: 'ciqual:1', name: "Flocons d'avoine", per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 }, source: 'ciqual' }, 80)
  render(<TodayPage />)
  const tile = await mealTile('Petit-déjeuner')
  expect(within(row(tile)).getByText('07:30')).toBeInTheDocument()
  expect(within(tile).getByText('300 kcal')).toBeInTheDocument()
  for (const macro of ['Protéines 10 g', 'Glucides 48 g', 'Lipides 6 g']) expect(within(tile).getByRole('img', { name: macro })).toBeInTheDocument()
  // Fermée, la tuile ne montre pas ses aliments ; touchée, elle s'ouvre, puis se referme.
  expect(within(tile).queryByText("Flocons d'avoine")).toBeNull()
  await userEvent.click(within(tile).getByRole('button', { name: 'Petit-déjeuner' }))
  expect(within(tile).getByText("Flocons d'avoine")).toBeInTheDocument()
  await userEvent.click(within(tile).getByRole('button', { name: 'Petit-déjeuner' }))
  expect(within(tile).queryByText("Flocons d'avoine")).toBeNull()
})

test('supprimer un repas avec lignes demande confirmation', async () => {
  const mealId = await createMeal('2026-11-20', 'Dîner', '20:00')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Riz', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }, source: 'ciqual' }, 200)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<TodayPage />)
  await userEvent.click(within(await mealTile('Dîner')).getByRole('button', { name: 'Dîner' }))
  await userEvent.click(screen.getByRole('button', { name: 'Options du repas Dîner' }))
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

test("en-tête : uniquement la date, avec l'année si ce n'est pas l'année en cours", () => {
  const { unmount } = render(<TodayPage />)
  expect(screen.getByRole('heading', { level: 1, name: 'Vendredi 20 novembre' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: "Aujourd'hui" })).toBeNull()
  unmount()
  setNow(new Date(2027, 0, 2, 10))
  render(<TodayPage />)
  expect(screen.getByRole('heading', { level: 1, name: 'Vendredi 20 novembre 2026' })).toBeInTheDocument()
})

test('quatre barres de progression, reste et valeurs', async () => {
  await db.profile.put(fullProfile)
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Journée', per100: { kcal: 2140, protein: 128, carbs: 270, fat: 58 }, source: 'ciqual' }, 100)
  render(<TodayPage />)
  expect(await screen.findByRole('img', { name: 'Calories : 70 %' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Protéines : 85 %' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Glucides : 71 %' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Lipides : 68 %' })).toBeInTheDocument()
  expect(screen.getByText(/^2\s140 \/ 3\s050$/)).toBeInTheDocument()
  expect(screen.getByText('128/150 g')).toBeInTheDocument()
  expect(screen.getByText('kcal restantes')).toBeInTheDocument()
  expect(screen.getByText('910')).toBeInTheDocument()
})

test('cible dépassée : on affiche le dépassement', async () => {
  await db.profile.put(fullProfile)
  const mealId = await createMeal('2026-11-20', 'Déjeuner', '12:45')
  await addEntry(mealId, { ref: 'ciqual:1', name: 'Festin', per100: { kcal: 3170, protein: 150, carbs: 380, fat: 85 }, source: 'ciqual' }, 100)
  render(<TodayPage />)
  expect(await screen.findByText('kcal en trop')).toBeInTheDocument()
  expect(screen.getByText('120')).toBeInTheDocument()
})

test("la dépense tapée un jour ne s'affiche pas sur le jour suivant", async () => {
  render(<TodayPage />)
  await openDay()
  await userEvent.type(screen.getByLabelText('Dépense totale du jour (kcal)'), '3000')
  await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
  await vi.waitFor(() => expect(location.hash).toBe('#/aujourdhui?d=2026-11-21'))
  await vi.waitFor(async () => expect((await db.expenditures.get('2026-11-20'))?.kcal).toBe(3000))
  // La tuile se referme en changeant de jour.
  await vi.waitFor(() => expect(screen.queryByLabelText('Dépense totale du jour (kcal)')).toBeNull())
  await openDay()
  await vi.waitFor(() => expect(screen.getByLabelText('Dépense totale du jour (kcal)')).toHaveValue(''))
  expect(await db.expenditures.get('2026-11-21')).toBeUndefined()
})

describe('compléments du jour', () => {
  const wheyFood = { foodRef: 'custom:w' as const, foodName: 'Whey (Marque)', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }
  const checkboxNames = () => screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))

  test('cocher la whey fait bouger les barres et le reste, sur un jour passé', async () => {
    await db.profile.put(fullProfile)
    await saveSupplement({ name: 'Whey', dose: '1 shaker', food: wheyFood })
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    render(<TodayPage />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Compléments' })).toBeInTheDocument()
    expect(screen.getByText('0 / 2')).toBeInTheDocument()
    expect(checkboxNames()).toEqual(['Whey pris', 'Créatine pris'])
    expect(screen.getByText(/^3\s050$/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Whey pris' }))
    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Whey pris' })).toBeChecked()
    // Cochée deux semaines après : l'heure de la coche n'est pas celle de la prise.
    expect(within(row(screen.getByRole('checkbox', { name: 'Whey pris' }))).getByText('Fait')).toBeInTheDocument()
    expect(within(row(screen.getByRole('checkbox', { name: 'Créatine pris' }))).getByText(/^À.faire$/)).toBeInTheDocument()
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

  test('complément supprimé : sa ligne reste cochée, décocher la fait disparaître', async () => {
    const wheyId = await saveSupplement({ name: 'Whey', food: wheyFood })
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    await takeSupplement('2026-11-20', (await listSupplements())[0])
    await deleteSupplement(wheyId)
    render(<TodayPage />)
    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    expect(checkboxNames()).toEqual(['Whey pris', 'Créatine pris'])
    expect(screen.getByRole('checkbox', { name: 'Whey pris' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Créatine pris' })).not.toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Whey pris' }))
    expect(await screen.findByText('0 / 1')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Whey pris' })).toBeNull()
  })

  test('aucun complément et aucune prise : pas de tuile', async () => {
    render(<TodayPage />)
    await screen.findByRole('button', { name: '+ Nouveau repas' })
    await screen.findByTestId('water-amount')
    expect(screen.queryByRole('heading', { name: 'Compléments' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  test('prise reliée aux protéines inconnues : astérisque affiché', async () => {
    await saveSupplement({ name: 'Gainer', food: { foodRef: 'custom:g', foodName: 'Gainer maison', grams: 100, per100: { kcal: 300, protein: null, carbs: null, fat: null } } })
    render(<TodayPage />)
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Gainer pris' }))
    // La ligne change de tuile une fois cochée : on attend la case cochée, pas l'ancienne ligne.
    expect(await screen.findByRole('checkbox', { name: 'Gainer pris', checked: true })).toBeInTheDocument()
    expect(screen.getByText('+300 kcal')).toBeInTheDocument()
    await openDay()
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
    await openDay()
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres 18 \/ 30 g$/))
    expect(screen.queryByText('* certaines valeurs non renseignées sont comptées 0')).toBeNull()
  })

  test('un aliment sans fibres : astérisque et note', async () => {
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 9 }), 200)
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1 }), 100)
    render(<TodayPage />)
    await openDay()
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres 18 \/ 30 g\*$/))
    expect(screen.getByText('* certaines valeurs non renseignées sont comptées 0')).toBeInTheDocument()
  })

  test('aucun aliment avec des fibres : non renseignées ; jour vide : 0', async () => {
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1 }), 100)
    render(<TodayPage />)
    await openDay()
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres non renseignées$/))
    await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
    await vi.waitFor(() => expect(screen.queryByText(/^Fibres/)).toBeNull())
    await openDay()
    await vi.waitFor(() => expect(fibres()).toHaveTextContent(/^Fibres 0 \/ 30 g$/))
  })

  test('l’eau ferme le fil ; les liens vers le détail et les 7 derniers jours', async () => {
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    await createMeal('2026-11-20', 'Dîner', '23:30')
    render(<TodayPage />)
    await screen.findByRole('heading', { level: 2, name: 'Compléments' })
    const rows = screen.getAllByRole('listitem').filter((li) => li.classList.contains('line'))
    expect(rows.at(-1)).toHaveTextContent(/^Eau/)
    expect(await within(rows.at(-1)!).findByRole('heading', { level: 2, name: /^Eau 0 \/ 2,5 L$/ })).toBeInTheDocument()
    await openDay()
    expect(screen.getByRole('link', { name: 'Détail du jour ›' })).toHaveAttribute('href', '#/aujourdhui/detail?d=2026-11-20')
    expect(screen.getByRole('link', { name: '7 derniers jours ›' })).toHaveAttribute('href', '#/aujourdhui/semaine?d=2026-11-20')
  })

  test('changer de jour : eau et fibres de ce jour-là', async () => {
    await db.water.put({ date: '2026-11-20', ml: 500 })
    const mealId = await createMeal('2026-11-20', 'Midi', '12:00')
    await addEntry(mealId, food({ kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 9 }), 100)
    render(<TodayPage />)
    await vi.waitFor(() => expect(screen.getByTestId('water-amount')).toHaveTextContent('0,5 / 2,5 L'))
    await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
    await vi.waitFor(() => expect(screen.getByTestId('water-amount')).toHaveTextContent('0 / 2,5 L'))
    await openDay()
    expect(fibres()).toHaveTextContent(/^Fibres 0 \/ 30 g$/)
    await userEvent.click(screen.getByRole('button', { name: '+ 25 cl' }))
    await vi.waitFor(async () => expect((await db.water.get('2026-11-21'))?.ml).toBe(250))
    expect((await db.water.get('2026-11-20'))?.ml).toBe(500)
  })
})

describe("aujourd'hui", () => {
  const TODAY = '2026-11-20'
  const rice = { ref: 'ciqual:1' as const, name: 'Riz', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }, source: 'ciqual' as const }
  const times = () => [...document.querySelectorAll('.line-time')].map((e) => e.textContent!.replace(/\s/g, ' '))

  beforeEach(() => {
    location.hash = '#/aujourdhui'
    setNow(new Date(2026, 10, 20, 16, 5))
  })

  test('le fil : repas noté, compléments à faire à l’heure qu’il est, repas proposés, eau', async () => {
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    await addEntry(await createMeal(TODAY, 'Déjeuner', '12:45'), rice, 200)
    render(<TodayPage />)
    await mealTile('Déjeuner')
    expect(times()).toEqual(['08:00', '12:45', 'À faire', '20:00', 'Eau'])
    expect(screen.queryByRole('button', { name: "Revenir à aujourd'hui" })).toBeNull()
  })

  test('« + Ajouter » sur Dîner crée le repas à 20:00 et ouvre sa tuile ; vide, il reste en pointillés', async () => {
    render(<TodayPage />)
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Ajouter au repas Dîner' }))
    await screen.findByRole('button', { name: 'Options du repas Dîner' })
    expect(await db.meals.toArray()).toMatchObject([{ date: TODAY, name: 'Dîner', time: '20:00' }])
    const tile = await mealTile('Dîner')
    expect(tile).toHaveClass('to-fill')
    expect(within(tile).getByRole('button', { name: 'Dîner' })).toHaveAttribute('aria-expanded', 'true')
  })

  test('cocher deux compléments d’affilée : les deux sont pris, à l’heure qu’il est', async () => {
    await saveSupplement({ name: 'Créatine', dose: '5 g' })
    await saveSupplement({ name: 'Zinc' })
    render(<TodayPage />)
    await screen.findByRole('checkbox', { name: 'Zinc pris' })
    await Promise.all(['Créatine pris', 'Zinc pris'].map((name) => userEvent.click(screen.getByRole('checkbox', { name }))))
    await vi.waitFor(() => expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2))
    expect(within(row(screen.getByRole('checkbox', { name: 'Zinc pris' }))).getByText('16:05')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Compléments' })).toBeNull()
    expect(await db.supplementIntakes.count()).toBe(2)
  })

  test('l’appli rouverte le lendemain montre le nouveau jour', async () => {
    render(<TodayPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Vendredi 20 novembre' })).toBeInTheDocument()
    setNow(new Date(2026, 10, 21, 7, 30))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(await screen.findByRole('heading', { level: 1, name: 'Samedi 21 novembre' })).toBeInTheDocument()
  })
})

test('revenir sur le jour d’un repas créé plus tôt ne fait plus défiler la page jusqu’à lui', async () => {
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  try {
    render(<TodayPage />)
    await userEvent.click(await screen.findByRole('button', { name: '+ Nouveau repas' }))
    await userEvent.click(screen.getByRole('button', { name: 'Collation' }))
    await mealTile('Collation')
    expect(scroll).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Jour précédent' }))
    await vi.waitFor(() => expect(screen.queryByRole('heading', { name: 'Collation' })).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: 'Jour suivant' }))
    await mealTile('Collation')
    expect(scroll).toHaveBeenCalledTimes(1)
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  }
})

describe('le défi en tête', () => {
  const duelCard = () => screen.findByRole('link', { name: /^Défi de l’année 2027/ })

  test('tout en haut, au-dessus de la date', async () => {
    location.hash = '#/aujourdhui'
    setNow(new Date(2027, 0, 1, 10))
    render(<TodayPage />)
    expect(screen.getByRole('main').firstElementChild).toBe(await duelCard())
  })

  test("parle toujours d'aujourd'hui, même sur un autre jour", async () => {
    setNow(new Date(2027, 1, 3, 10))
    await db.duelDays.add({ date: '2027-02-03', sets: [20] })
    render(<TodayPage />)
    expect(await duelCard()).toHaveTextContent('Jour 34 sur 365')
    expect(await duelCard()).toHaveTextContent('20 / 34 pompes aujourd’hui')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('20 novembre')
  })

  test('la page s’ouvre en haut, même en venant d’une page défilée', () => {
    // Les navigateurs récents rendent une promesse : elle ne doit pas servir de nettoyage d'effet, sinon quitter la page plante.
    const scrollTo = vi.spyOn(window, 'scrollTo').mockReturnValue(Promise.resolve() as never)
    const { unmount } = render(<TodayPage />)
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
    expect(unmount).not.toThrow()
    scrollTo.mockRestore()
  })

  test('absent tant que le défi n’a pas commencé', async () => {
    render(<TodayPage />)
    await screen.findByRole('button', { name: 'Détails de la journée' })
    expect(screen.queryByRole('link', { name: /^Défi de/ })).toBeNull()
  })
})
