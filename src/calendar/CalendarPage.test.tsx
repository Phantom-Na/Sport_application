import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ROUTES, currentRoute, useHashRoute } from '../app/router'
import { db } from '../db/db'
import { match, training } from '../football/testFootball'
import { run } from '../running/testRuns'
import { resetDb } from '../test/resetDb'
import { WorkoutModule } from '../workout/WorkoutModule'
import { at, w } from '../workout/testWorkouts'
import { plan } from './testPlans'

beforeEach(async () => {
  await resetDb()
  // Jeudi 10 décembre 2026, midi.
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
  location.hash = ''
})
afterEach(() => vi.useRealTimers())

const App = () => <WorkoutModule {...useHashRoute()} />
const open = async (query = '') => {
  location.hash = `${ROUTES.calendar}${query}`
  const view = render(<App />)
  await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('aria-busy'))
  return view
}
const plain = (el: HTMLElement) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const day = (name: RegExp) => screen.getByRole('button', { name })
const panel = () => screen.getByRole('region', { name: /décembre|janvier/ })
const total = () => document.querySelector<HTMLElement>('.cal-total')!
const rows = (within_: HTMLElement) => within(within_).queryAllByRole('link').map(plain).filter((t) => !t.startsWith('+'))
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))

const strength = { ...w(8, 'terminee'), id: 'dos', name: 'Dos / Biceps', startedAt: at(8, 12, 10), endedAt: at(8, 13, 15) }
const seed = () =>
  Promise.all([
    db.workouts.add(strength),
    db.runs.add(run(8, 6.2, 2100, { id: 'r8', time: '18:30' })),
    db.football.bulkAdd([match(1, 3, 1, 0, 0, { id: 'm1' }), training(3, { id: 't3', time: '19:00' })]),
    db.plans.bulkAdd([plan(3, 'football', '19:00', { id: 'foot', weekly: true, minutes: 90 }), plan(7, 'velo', '09:30', { id: 'velo' })]),
  ])

describe('le mois', () => {
  test('dit ce qui est fait, prévu ou pas fait chaque jour, et le total du mois', async () => {
    await seed()
    await open()
    expect(screen.getByRole('heading', { level: 1, name: 'Calendrier' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Décembre 2026' })).toBeInTheDocument()
    expect(day(/^Mardi 8 décembre\. Fait : Musculation, Course à pied\.$/)).toBeInTheDocument()
    expect(day(/^Lundi 7 décembre\. Prévu, pas fait : Vélo\.$/)).toBeInTheDocument()
    expect(day(/^Jeudi 17 décembre\. Prévu : Football\.$/)).toBeInTheDocument()
    expect(day(/^Mercredi 9 décembre$/)).toBeInTheDocument()
    expect(plain(total())).toBe('4 séances · 4 h 25 de sport · 4 prévues')
  })

  test('s’ouvre sur aujourd’hui ; toucher un jour montre ses séances, avec leurs heures et leur durée', async () => {
    await seed()
    await open()
    expect(day(/^Jeudi 10 décembre, aujourd’hui/)).toHaveAttribute('aria-pressed', 'true')
    expect(plain(panel())).toContain('aujourd’hui')
    expect(rows(panel())).toEqual(['FootballPrévu19:00 → 20:301 h 30'])

    await userEvent.click(day(/^Mardi 8/))
    expect(await screen.findByRole('region', { name: 'Mardi 8 décembre' })).toBeInTheDocument()
    expect(plain(panel())).toContain('1 h 40 en tout')
    expect(rows(panel())).toEqual(['MusculationDos / Biceps12:10 → 13:151 h 05', 'Course à pied6,2 km18:30 → 19:0535 min'])
    expect(day(/^Mardi 8/)).toHaveAttribute('aria-pressed', 'true')
  })

  test('une séance faite ouvre sa page et y revient ; une séance prévue ouvre son formulaire', async () => {
    await seed()
    await open('?d=2026-12-08')
    const back = encodeURIComponent(`${ROUTES.calendar}?d=2026-12-08`)
    const links = within(panel()).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(links).toEqual([`#${ROUTES.workout}?fin=dos&retour=${back}`, `#${ROUTES.runDone}?id=r8&retour=${back}`, `#${ROUTES.planForm}?d=2026-12-08`])
    await userEvent.click(day(/^Lundi 7/))
    const missed = await screen.findByRole('link', { name: /Vélo/ })
    expect(plain(missed)).toBe('VéloPrévu, pas fait09:30 → 10:301 h 00')
    expect(missed).toHaveAttribute('href', `#${ROUTES.planForm}?d=2026-12-07&id=velo`)
  })

  test('un jour sans rien le dit', async () => {
    await open('?d=2026-12-09')
    expect(panel()).toHaveTextContent('Rien ce jour-là.')
  })

  test('les flèches changent de mois, ouvrent le 1er, et reviennent à aujourd’hui ; pas plus haut que la première séance', async () => {
    await seed()
    await open()
    // Au bout, la flèche garde le focus : désactivée pour de bon, elle le perdrait.
    expect(day(/^Mois précédent/)).toHaveAttribute('aria-disabled', 'true')
    await press('Mois précédent')
    await press('Mois suivant')
    expect(await screen.findByRole('heading', { level: 2, name: 'Janvier 2027' })).toBeInTheDocument()
    expect(panel()).toHaveAccessibleName('Vendredi 1er janvier 2027')
    await press('Mois précédent')
    expect(await screen.findByRole('heading', { level: 2, name: 'Décembre 2026' })).toBeInTheDocument()
    expect(panel()).toHaveAccessibleName('Jeudi 10 décembre')
  })

  test('une date impossible dans l’adresse ouvre aujourd’hui', async () => {
    await open('?d=2026-02-31')
    expect(panel()).toHaveAccessibleName('Jeudi 10 décembre')
  })

  test('à minuit, aujourd’hui avance', async () => {
    await open()
    vi.setSystemTime(new Date(2026, 11, 11, 0, 1))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(panel()).toHaveAccessibleName('Vendredi 11 décembre')
  })
})

test('toucher un jour amène son détail à l’écran ; les flèches, non', async () => {
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  try {
    await seed()
    await open('?vue=semaine')
    await press('Semaine suivante')
    await press('Semaine précédente')
    await waitFor(() => expect(panel()).toHaveAccessibleName('Jeudi 10 décembre'))
    expect(scroll).not.toHaveBeenCalled()
    await userEvent.click(day(/^Mardi 8/))
    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1))
    expect(panel()).toHaveAccessibleName('Mardi 8 décembre')
    await userEvent.click(day(/^Mardi 8/))
    expect(scroll).toHaveBeenCalledTimes(2)
    await press('Semaine suivante')
    await waitFor(() => expect(panel()).toHaveAccessibleName('Lundi 14 décembre'))
    expect(scroll).toHaveBeenCalledTimes(2)
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  }
})

test('ce qui est prévu aujourd’hui garde sa date dans l’adresse : rouvert le lendemain, c’est toujours lui', async () => {
  await db.plans.add(plan(10, 'velo', '18:00', { id: 'velo' }))
  await open()
  expect(screen.getByRole('link', { name: /Vélo/ })).toHaveAttribute('href', `#${ROUTES.planForm}?d=2026-12-10&id=velo`)
})

describe('la semaine', () => {
  test('sept jours, le total de la semaine, et le même détail dessous', async () => {
    await seed()
    await open()
    await press('Semaine')
    expect(await screen.findByRole('heading', { level: 2, name: '7 – 13 décembre' })).toBeInTheDocument()
    expect(currentRoute().params.get('vue')).toBe('semaine')
    expect(plain(total())).toBe('2 séances · 1 h 40 de sport · 1 prévue')
    const tuesday = day(/^Mardi 8 décembre\. Fait : Musculation, Course à pied\.$/)
    const blocks = [...tuesday.querySelectorAll<HTMLElement>('.cal-block')]
    expect(blocks).toHaveLength(2)
    expect(parseFloat(blocks[0].style.top)).toBeLessThan(parseFloat(blocks[1].style.top))
    // Prévu et pas fait : rien dans la colonne.
    expect(day(/^Lundi 7/).querySelector('.cal-block')).toBeNull()
    await userEvent.click(tuesday)
    await waitFor(() => expect(rows(panel())).toHaveLength(2))
  })

  test('les flèches changent de semaine, à cheval sur deux mois ou deux ans', async () => {
    await seed()
    await open('?vue=semaine&d=2026-12-24')
    await press('Semaine suivante')
    expect(await screen.findByRole('heading', { level: 2, name: '28 déc. – 3 janv. 2027' })).toBeInTheDocument()
    expect(panel()).toHaveAccessibleName('Lundi 28 décembre')
    for (let i = 0; i < 4; i++) await press('Semaine précédente')
    expect(await screen.findByRole('heading', { level: 2, name: '30 nov. – 6 déc.' })).toBeInTheDocument()
    expect(day(/^Semaine précédente/)).toHaveAttribute('aria-disabled', 'true')
    expect(day(/^Semaine précédente/)).toHaveFocus()
  })
})

describe('la liste', () => {
  const book = (name: string) => screen.getByRole('region', { name })

  test('les trois prochaines, puis toutes ; les séances faites, semaine par semaine', async () => {
    await seed()
    await open('?vue=liste')
    expect(rows(book('À venir'))).toHaveLength(3)
    expect(plain(book('À venir'))).toContain('4 prévues')
    await press('Voir la suivante')
    expect(rows(book('À venir'))).toHaveLength(4)
    expect(book('À venir')).toHaveTextContent('Ce qui se répète est montré 4 semaines à l’avance.')
    expect(rows(book('Cette semaine'))).toEqual(['MusculationDos / Biceps12:10 → 13:151 h 05', 'Course à pied6,2 km18:30 → 19:0535 min'])
    expect(plain(book('Cette semaine'))).toContain('2 séances · 1 h 40')
    expect(rows(book('30 nov. – 6 déc.'))).toHaveLength(2)
  })

  test('une séance d’un autre mois dit lequel', async () => {
    await db.plans.bulkAdd([plan(19, 'velo'), plan('2027-03-20', 'course')])
    await open('?vue=liste')
    expect(plain(book('À venir'))).toContain('sam. 19Vélo')
    expect(plain(book('À venir'))).toContain('sam. 20 marsCourse à pied')
  })

  test('les semaines plus anciennes viennent à la demande', async () => {
    await db.runs.bulkAdd([0, 1, 2, 3, 4, 5].map((n) => run(8, 5, 1800, { date: new Date(Date.UTC(2026, 11, 8 - 7 * n)).toISOString().slice(0, 10) })))
    await open('?vue=liste')
    expect(screen.getAllByRole('region')).toHaveLength(1 + 4)
    await press('Voir les semaines d’avant')
    expect(screen.getAllByRole('region')).toHaveLength(1 + 6)
    expect(screen.queryByRole('button', { name: 'Voir les semaines d’avant' })).toBeNull()
  })

  test('montrer les suivantes garde le fil : le focus va à la première qui apparaît', async () => {
    await seed()
    await open('?vue=liste')
    await press(/^Voir la suivante$|^Voir les \d+ suivantes$/)
    expect(within(book('À venir')).getAllByRole('link')[3]).toHaveFocus()
  })

  test('sans rien : le dit, et propose de prévoir', async () => {
    await open('?vue=liste')
    expect(book('À venir')).toHaveTextContent('Rien de prévu.')
    expect(screen.getByText(/Tes séances arrivent ici toutes seules/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Prévoir un entraînement/ })).toHaveAttribute('href', `#${ROUTES.planForm}?vue=liste`)
  })
})

test('changer de jour ou de vue ne remonte pas la page et n’ajoute pas d’étape au retour', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  await seed()
  await open()
  const steps = history.length
  scroll.mockClear()
  await userEvent.click(day(/^Mardi 8/))
  await press('Semaine')
  await userEvent.click(await screen.findByRole('button', { name: 'Semaine suivante' }))
  expect(scroll).not.toHaveBeenCalled()
  expect(history.length).toBe(steps)
  expect(screen.getByRole('link', { name: /Retour/ })).toHaveAttribute('href', `#${ROUTES.sport}`)
})
