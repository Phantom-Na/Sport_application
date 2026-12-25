import { render, screen, within } from '@testing-library/react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { kg, w } from './testWorkouts'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = () => render(<WorkoutModule path={ROUTES.strength} params={new URLSearchParams()} />)
const cardTitles = (container: HTMLElement) => [...container.querySelectorAll('.hub-card strong')].map((s) => s.textContent)

test('base vide : Échelon, Mon programme, Progression et Exercices, retour à Sport', async () => {
  const { container } = open()
  expect(screen.getByRole('heading', { level: 1, name: 'Musculation' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  expect(cardTitles(container)).toEqual(['Échelon', 'Mon programme', 'Progression', 'Exercices'])
  const rank = screen.getByRole('link', { name: /^Échelon/ })
  expect(rank).toHaveAttribute('href', '#/programme/echelon')
  expect(await within(rank).findByText(/Cérès · 1 sur 12 · 0\sXP/)).toBeInTheDocument()
  expect(rank.querySelector('[data-planet="Cérès"]')).not.toBeNull()
  const progression = screen.getByRole('link', { name: /^Progression/ })
  expect(progression).toHaveAttribute('href', '#/programme/progression')
  expect(await within(progression).findByText('Termine une séance pour suivre tes charges')).toBeInTheDocument()
  const mine = screen.getByRole('link', { name: /^Mon programme/ })
  expect(mine).toHaveAttribute('href', '#/programme/mon-programme')
  expect(mine).toHaveTextContent('Crée ton programme')
  const library = screen.getByRole('link', { name: /^Exercices/ })
  expect(library).toHaveAttribute('href', '#/programme/exercices')
  expect(library).toHaveTextContent('708 exercices · 16 groupes musculaires')
})

test('base remplie : échelon atteint, « 2 / 3 séances cette semaine » et les exercices suivis', async () => {
  await db.programSessions.add({ id: 'a', name: 'Pecs', order: 0, exercises: [{ exerciseId: 'bench', name: 'bench', sets: 1, mode: 'poids' }] })
  await db.workouts.bulkAdd([w(1, 'terminee'), w(2, 'terminee'), w(3, 'terminee'), w(8, 'terminee', [['bench', [kg(50, 10)]]]), w(9, 'terminee')])
  open()
  expect(await screen.findByText('2 / 3 séances cette semaine')).toBeInTheDocument()
  const rank = screen.getByRole('link', { name: /^Échelon/ })
  expect(within(rank).getByText(/Pluton · 2 sur 12 · 600\sXP/)).toBeInTheDocument()
  // Toujours 60 kg au développé couché (50 kg le 8) : pas d'écart positif.
  expect(screen.getByRole('link', { name: /^Progression/ })).toHaveTextContent('1 exercice suivi')
})

test('Progression : la meilleure progression sur la carte', async () => {
  await db.workouts.bulkAdd([w(1, 'terminee', [['bench', [kg(10, 10)]], ['row', [kg(30, 10)]]]), w(3, 'terminee', [['bench', [kg(20, 10)]], ['row', [kg(32.5, 10)]]])])
  open()
  expect(await screen.findByText('Meilleure progression : bench +10 kg')).toBeInTheDocument()
})

test('meilleure progression : le nom actuel d’un exercice perso', async () => {
  const done = [w(1, 'terminee', [['perso:p1', [kg(10, 10)]]]), w(3, 'terminee', [['perso:p1', [kg(20, 10)]]])]
  for (const x of done) x.exercises[0].name = 'A'
  await db.workouts.bulkAdd(done)
  await db.customExercises.add({ id: 'perso:p1', name: 'B', mode: 'poids' })
  open()
  expect(await screen.findByText('Meilleure progression : B +10 kg')).toBeInTheDocument()
})
