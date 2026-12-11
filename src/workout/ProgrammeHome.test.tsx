import { render, screen, within } from '@testing-library/react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { kg, w } from './testWorkouts'
import { startWorkout } from './workoutRepo'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const home = (path: string = ROUTES.programme) => render(<WorkoutModule path={path} params={new URLSearchParams()} />)
const cardTitles = (container: HTMLElement) => [...container.querySelectorAll('.hub-card strong')].map((s) => s.textContent)

test('base vide : Échelon à Cérès, Mon programme invite à créer son programme', async () => {
  const { container } = home()
  expect(screen.getByRole('heading', { level: 1, name: 'Programme' })).toBeInTheDocument()
  expect(cardTitles(container)).toEqual(['Échelon', 'Mon programme', 'Progression', 'Exercices'])
  const progression = screen.getByRole('link', { name: /^Progression/ })
  expect(progression).toHaveAttribute('href', '#/programme/progression')
  expect(await within(progression).findByText('Termine une séance pour suivre tes charges')).toBeInTheDocument()
  const rank = screen.getByRole('link', { name: /^Échelon/ })
  expect(rank).toHaveAttribute('href', '#/programme/echelon')
  expect(await within(rank).findByText(/Cérès · 1 sur 12 · 0\sXP/)).toBeInTheDocument()
  expect(rank.querySelector('[data-planet="Cérès"]')).not.toBeNull()
  const mine = screen.getByRole('link', { name: /Mon programme/ })
  expect(mine).toHaveAttribute('href', '#/programme/mon-programme')
  expect(await screen.findByText('Crée ton programme')).toBeInTheDocument()
  expect(mine.querySelector('[data-planet]')).toBeNull()
  expect(mine).not.toHaveTextContent('Échelon')
  expect(mine).not.toHaveTextContent('Bientôt')
  const library = screen.getByRole('link', { name: /Exercices/ })
  expect(library).toHaveAttribute('href', '#/programme/exercices')
  expect(library).toHaveTextContent('708 exercices · 16 groupes musculaires')
  expect(screen.queryByRole('link', { name: '‹ Retour' })).toBeNull()
})

test('base remplie : échelon atteint et « 2 / 3 séances cette semaine »', async () => {
  await db.programSessions.add({ id: 'a', name: 'Pecs', order: 0, exercises: [{ exerciseId: 'bench', name: 'bench', sets: 1, mode: 'poids' }] })
  // Semaine précédente : 3 séances + bonus = 400 XP → Pluton ; cette semaine : 2 séances.
  await db.workouts.bulkAdd([w(1, 'terminee'), w(2, 'terminee'), w(3, 'terminee'), w(8, 'terminee', [['bench', [kg(50, 10)]]]), w(9, 'terminee')])
  home()
  const mine = screen.getByRole('link', { name: /Mon programme/ })
  expect(await screen.findByText('2 / 3 séances cette semaine')).toBeInTheDocument()
  expect(mine).not.toHaveTextContent('Pluton')
  const rank = screen.getByRole('link', { name: /^Échelon/ })
  expect(within(rank).getByText(/Pluton · 2 sur 12 · 600\sXP/)).toBeInTheDocument()
  expect(rank.querySelector('[data-planet="Pluton"]')).not.toBeNull()
  // Toujours 60 kg au développé couché (50 kg le 8) : pas d'écart positif.
  expect(within(screen.getByRole('link', { name: /^Progression/ })).getByText('1 exercice suivi')).toBeInTheDocument()
})

test('Progression : la meilleure progression sur la carte', async () => {
  await db.workouts.bulkAdd([w(1, 'terminee', [['bench', [kg(10, 10)]], ['row', [kg(30, 10)]]]), w(3, 'terminee', [['bench', [kg(20, 10)]], ['row', [kg(32.5, 10)]]])])
  home()
  expect(await screen.findByText('Meilleure progression : bench +10 kg')).toBeInTheDocument()
})

test('chemin inconnu sous Programme : l’accueil', () => {
  home('/programme/xyz')
  expect(screen.getByRole('heading', { level: 1, name: 'Programme' })).toBeInTheDocument()
})

test('les pages de Programme s’ouvrent en haut', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const { rerender } = home()
  rerender(<WorkoutModule path={ROUTES.myProgramme} params={new URLSearchParams()} />)
  expect(scrollTo).toHaveBeenCalledTimes(2)
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  scrollTo.mockRestore()
})

test('séance en cours : « Reprendre la séance » dès l’accueil de Programme', async () => {
  const pecs = { id: 'a', name: 'Pecs', order: 0, exercises: [{ exerciseId: 'bench', name: 'bench', sets: 1, mode: 'poids' as const }] }
  await db.programSessions.add(pecs)
  await startWorkout(pecs, new Date(2026, 11, 10, 11))
  home()
  expect(await screen.findByRole('link', { name: 'Reprendre la séance Pecs' })).toHaveAttribute('href', '#/programme/seance')
  expect(screen.getByRole('link', { name: /Mon programme/ })).toHaveAttribute('href', '#/programme/mon-programme')
})

test('sans séance en cours : pas de « Reprendre »', async () => {
  home()
  await screen.findByText('Crée ton programme')
  expect(screen.queryByRole('link', { name: /Reprendre/ })).toBeNull()
})

test('meilleure progression : le nom actuel d’un exercice perso', async () => {
  const done = [w(1, 'terminee', [['perso:p1', [kg(10, 10)]]]), w(3, 'terminee', [['perso:p1', [kg(20, 10)]]])]
  for (const x of done) x.exercises[0].name = 'A'
  await db.workouts.bulkAdd(done)
  await db.customExercises.add({ id: 'perso:p1', name: 'B', mode: 'poids' })
  home()
  expect(await screen.findByText('Meilleure progression : B +10 kg')).toBeInTheDocument()
})
