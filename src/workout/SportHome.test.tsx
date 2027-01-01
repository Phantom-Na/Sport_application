import { act, render, screen, waitFor } from '@testing-library/react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { plan } from '../calendar/testPlans'
import { match, training } from '../football/testFootball'
import { ride } from '../cycling/testRides'
import { run } from '../running/testRuns'
import { swim } from '../swimming/testSwims'
import { kg, w } from './testWorkouts'
import { startWorkout } from './workoutRepo'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const home = (path: string = ROUTES.sport) => render(<WorkoutModule path={path} params={new URLSearchParams()} />)
const plain = (el: HTMLElement) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const cardTitles = (container: HTMLElement) => [...container.querySelectorAll('.sport-card strong')].map((s) => s.textContent)

const PECS = { id: 'a', name: 'Pecs', order: 0, exercises: [{ exerciseId: 'bench', name: 'bench', sets: 1, mode: 'poids' as const }] }

test('base vide : une tuile par sport, au premier échelon, qui invite à commencer', async () => {
  const { container } = home()
  expect(screen.getByRole('heading', { level: 1, name: 'Sport' })).toBeInTheDocument()
  expect(await screen.findByText('Crée ton programme')).toBeInTheDocument()
  expect(cardTitles(container)).toEqual(['Musculation', 'Course à pied', 'Vélo', 'Natation', 'Football'])
  const strength = screen.getByRole('link', { name: /^Musculation/ })
  expect(strength).toHaveAttribute('href', '#/programme/musculation')
  expect(plain(strength)).toContain('Cérès · 0 XP')
  expect(plain(strength)).toContain('0 / 3 séances cette semaine')
  const running = screen.getByRole('link', { name: /^Course à pied/ })
  expect(running).toHaveAttribute('href', '#/programme/course')
  expect(plain(running)).toContain('Escargot · 0 XP')
  expect(plain(running)).toContain('0 / 10 km cette semaine')
  expect(running).toHaveTextContent('Note ta première course')
  expect(strength.querySelector('[data-rank="Cérès"]')).not.toBeNull()
  expect(running.querySelector('[data-rank="Escargot"]')).not.toBeNull()
  expect(screen.queryByRole('link', { name: '‹ Retour' })).toBeNull()
})

test('base remplie : l’échelon, la semaine et la suite de chaque sport', async () => {
  await db.programSessions.bulkAdd([PECS, { ...PECS, id: 'b', name: 'Dos / Biceps', order: 1 }])
  await db.programSettings.put({ key: 'weeklyRunKm', value: 15 })
  // Semaine précédente : 3 séances + bonus = 400 XP ; cette semaine : 2 séances, et 2 courses (+10 : plus longue).
  await db.workouts.bulkAdd([w(1, 'terminee'), w(2, 'terminee'), w(3, 'terminee'), w(8, 'terminee', [['bench', [kg(50, 10)]]]), w(9, 'terminee')])
  await db.runs.bulkAdd([run(9, 8, 2592), run(7, 4.95, 1750)])
  home()
  expect(await screen.findByText('Prochaine séance : Dos / Biceps')).toBeInTheDocument()
  const strength = screen.getByRole('link', { name: /^Musculation/ })
  expect(plain(strength)).toContain('Pluton · 600 XP')
  expect(plain(strength)).toContain('2 / 3 séances cette semaine')
  expect(strength.querySelector('[data-rank="Pluton"]')).not.toBeNull()
  const running = screen.getByRole('link', { name: /^Course à pied/ })
  expect(plain(running)).toContain('Escargot · 210 XP')
  expect(plain(running)).toContain('12,95 / 15 km cette semaine')
  expect(plain(running)).toContain('Dernière course : 8 km à 5:24 /km')
})

test('tuile Vélo : le sommet en cours, la semaine et la dernière sortie', async () => {
  home()
  const tile = await screen.findByRole('link', { name: /^Vélo/ })
  expect(tile).toHaveAttribute('href', '#/programme/velo')
  expect(plain(tile)).toBe('Vélo Butte Montmartre · 0 / 130 m›0 / 50 km cette semaineNote ta première sortie')
  await db.rides.bulkAdd([ride(8, 19, 3120, 90), ride(10, 42.5, 6510, 520)])
  await waitFor(() => expect(plain(tile)).toBe('Vélo Puy de Dôme · 480 / 1 465 m›61,5 / 50 km cette semaineDernière sortie : 42,5 km et 520 m grimpés'))
  await db.rides.add(ride(10, 20, 3600, undefined, { time: '18:00' }))
  await waitFor(() => expect(plain(tile)).toMatch(/Dernière sortie : 20 km$/))
})

test('tuile Natation : l’échelon, la semaine et la dernière séance', async () => {
  home()
  const tile = await screen.findByRole('link', { name: /^Natation/ })
  expect(tile).toHaveAttribute('href', '#/programme/natation')
  expect(plain(tile)).toBe('Natation Crevette · 0 XP🦐›0 / 3 km cette semaineNote ta première séance')
  await db.swims.bulkAdd([swim(8, 1500, 1980), swim(10, 1800, 2304)])
  await waitFor(() => expect(plain(tile)).toBe('Natation Crevette · 320 XP🦐›3,3 / 3 km cette semaineDernière séance : 1 800 m à 2:08 /100 m'))
  expect(tile.querySelector('[data-rank="Crevette"]')).not.toBeNull()
})

test('tuile Football : la division, les jours joués et la dernière séance', async () => {
  home()
  const tile = await screen.findByRole('link', { name: /^Football/ })
  expect(tile).toHaveAttribute('href', '#/programme/football')
  expect(plain(tile)).toBe('Football Départemental 6 · 0 XPD6›0 / 2 séances cette semaineNote ton premier match')
  await db.football.bulkAdd([training(7), match(9, 3, 1, 1, 0)])
  await waitFor(() => expect(plain(tile)).toBe('Football Départemental 5 · 310 XPD5›2 / 2 séances cette semaineDernier match : gagné 3 – 1'))
  expect(tile.querySelector('[data-rank="Départemental 5"]')).not.toBeNull()
  await db.football.add(training(10))
  await waitFor(() => expect(plain(tile)).toContain('Dernier entraînement : 75 min'))
})

test('appli gardée ouverte jusqu’au lundi suivant : les deux semaines repartent de zéro', async () => {
  await db.workouts.add(w(9, 'terminee'))
  await db.runs.add(run(9, 8, 2592))
  home()
  const strength = await screen.findByRole('link', { name: /^Musculation/ })
  expect(plain(strength)).toContain('1 / 3 séances')
  vi.setSystemTime(new Date(2026, 11, 14, 8))
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(plain(strength)).toContain('0 / 3 séances')
  expect(plain(screen.getByRole('link', { name: /^Course à pied/ }))).toContain('0 / 10 km')
})

test('chemin inconnu sous Sport : l’accueil', () => {
  home('/programme/xyz')
  expect(screen.getByRole('heading', { level: 1, name: 'Sport' })).toBeInTheDocument()
})

test('les pages de Sport s’ouvrent en haut', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const { rerender } = home()
  rerender(<WorkoutModule path={ROUTES.myProgramme} params={new URLSearchParams()} />)
  expect(scrollTo).toHaveBeenCalledTimes(2)
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  scrollTo.mockRestore()
})

test('séance en cours : « Reprendre la séance » dès l’accueil de Sport', async () => {
  await db.programSessions.add(PECS)
  await startWorkout(PECS, new Date(2026, 11, 10, 11))
  home()
  expect(await screen.findByRole('link', { name: 'Reprendre la séance Pecs' })).toHaveAttribute('href', '#/programme/seance')
  expect(plain(screen.getByRole('link', { name: /^Musculation/ }))).toContain('Séance en cours : Pecs')
})

test('sans séance en cours : pas de « Reprendre »', async () => {
  home()
  await screen.findByText('Crée ton programme')
  expect(screen.queryByRole('link', { name: /Reprendre/ })).toBeNull()
})

describe('la carte du calendrier', () => {
  const card = async () => (await screen.findByRole('link', { name: /Calendrier/ })) as HTMLAnchorElement

  test('en tête, la semaine et ce qu’elle compte ; elle ouvre le calendrier', async () => {
    await db.football.add(training(8))
    await db.plans.add(plan(13, 'velo'))
    home()
    const link = await card()
    expect(link).toHaveAttribute('href', `#${ROUTES.calendar}`)
    expect(link).toHaveTextContent('1 séance faite, 1 prévue cette semaine')
    expect(link.querySelectorAll('.cal-marks')).toHaveLength(7)
    expect(link.compareDocumentPosition(document.querySelector('.sport-card')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test('sans rien cette semaine, elle le dit', async () => {
    home()
    expect(await card()).toHaveTextContent('Rien cette semaine')
  })
})
