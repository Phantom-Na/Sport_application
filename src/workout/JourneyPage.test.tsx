import { render, screen, within } from '@testing-library/react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { run } from '../running/testRuns'
import { kg, w } from './testWorkouts'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = () => render(<WorkoutModule path={ROUTES.rank} params={new URLSearchParams()} />)
const row = (name: string) => within(screen.getByRole('listitem', { name: new RegExp(name) }))

test('Échelon : carte de l’échelon, totaux, dates d’atteinte, échelon actuel et seuils suivants', async () => {
  // 3 séances + bonus la semaine du 30 nov. (400 XP le 2 déc.), puis un record le 8 déc.
  await db.workouts.bulkAdd([
    w(-0, 'terminee', [['bench', [kg(60, 10)]]]),
    w(1, 'terminee'),
    w(2, 'terminee'),
    w(8, 'terminee', [['bench', [kg(65, 10)]]]),
  ])
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Échelon' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  const totals = await screen.findByRole('group', { name: 'Totaux' })
  expect(screen.getByText('Ton échelon · 2 sur 12')).toBeInTheDocument()
  expect(screen.getByText(/510 XP · encore 490 XP avant Lune/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Voir tous les échelons/ })).toBeNull()
  expect(totals).toHaveTextContent('510XP au total')
  expect(totals).toHaveTextContent('4séances')
  expect(totals).toHaveTextContent('1record')
  expect(row('Cérès').getByText('Au départ')).toBeInTheDocument()
  expect(row('Pluton').getByText('Toi')).toBeInTheDocument()
  expect(row('Pluton').getByText(/510 XP · prochain à 1\s000 XP/)).toBeInTheDocument()
  expect(row('Lune').getByText(/À 1\s000 XP/)).toBeInTheDocument()
  expect(row('Soleil').getByText(/À 22\s000 XP/)).toBeInTheDocument()
})

test('date d’atteinte : celle de la séance qui franchit le seuil', async () => {
  // 24–26 nov. : 400 XP (Pluton le 26) ; 1er–3 déc. : 800 ; 8 et 9 déc. : 1 000 (Lune le 9).
  const days = [-6, -5, -4, 1, 2, 3, 8, 9]
  await db.workouts.bulkAdd(days.map((d) => w(d, 'terminee')))
  open()
  await screen.findByRole('group', { name: 'Totaux' })
  expect(row('Pluton').getByText('Atteint le 26 nov.')).toBeInTheDocument()
  expect(row('Lune').getByText('Toi')).toBeInTheDocument()
  expect(row('Lune').getByText(/1\s000 XP · prochain à 1\s800 XP/)).toBeInTheDocument()
})

test('au Soleil : « Échelon maximal atteint »', async () => {
  await db.workouts.bulkAdd(Array.from({ length: 200 }, (_, i) => w(10 - i, 'terminee')))
  open()
  await screen.findByRole('group', { name: 'Totaux' })
  expect(row('Soleil').getByText(/Échelon maximal atteint/)).toBeInTheDocument()
  expect(row('Soleil').getByText('Toi')).toBeInTheDocument()
})

test('Échelon : les courses comptent dans l’XP, les records et les totaux', async () => {
  await db.workouts.add(w(7, 'terminee'))
  await db.runs.bulkAdd([run(8, 5, 1700), run(9, 5, 1600)])
  open()
  const totals = await screen.findByRole('group', { name: 'Totaux' })
  expect(totals).toHaveTextContent('310XP au total')
  expect(totals).toHaveTextContent('1séance')
  expect(totals).toHaveTextContent('2courses')
  expect(totals).toHaveTextContent('1record')
})

test('Échelon : sans course, rien ne change dans les totaux', async () => {
  await db.workouts.add(w(7, 'terminee'))
  open()
  expect(await screen.findByRole('group', { name: 'Totaux' })).not.toHaveTextContent('course')
})
