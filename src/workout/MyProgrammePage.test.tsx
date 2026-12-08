import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { ProgramSession } from '../db/types'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { currentWorkout, startWorkout } from './workoutRepo'
import { w } from './testWorkouts'

const ex = (id: string) => ({ exerciseId: id, name: id, sets: 3, mode: 'poids' as const })
const A: ProgramSession = { id: 'a', name: 'Pecs / Triceps', order: 0, exercises: [ex('bench'), ex('dips')] }
const B: ProgramSession = { id: 'b', name: 'Dos / Biceps', order: 1, exercises: [ex('row')] }

beforeEach(async () => {
  await resetDb()
  location.hash = '#/programme/mon-programme'
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = (path: string = ROUTES.myProgramme) => render(<WorkoutModule path={path} params={new URLSearchParams()} />)

test('base vide : Cérès à 0 XP et « Crée ta première séance »', async () => {
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Mon programme' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  expect(await screen.findByRole('link', { name: 'Crée ta première séance' })).toHaveAttribute('href', '#/programme/mon-programme/modifier')
  const rank = screen.getByRole('link', { name: /Voir ton parcours/ })
  expect(rank).toHaveAttribute('href', '#/programme/mon-programme/parcours')
  expect(rank).toHaveTextContent('Cérès')
  expect(rank).toHaveTextContent(/0 XP · encore 400 XP avant Pluton/)
  expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
})

test('prochaine séance, puis « Commencer » crée la séance en cours et ouvre la séance', async () => {
  await db.programSessions.bulkAdd([A, B])
  await db.workouts.add(w(9, 'terminee', undefined, 3, 18, 'a'))
  open()
  const next = (await screen.findByRole('heading', { name: 'Prochaine séance' })).closest('section')!
  expect(within(next).getByText('Dos / Biceps')).toBeInTheDocument()
  expect(within(next).getByText('1 exercice · 3 séries')).toBeInTheDocument()
  const cycle = screen.getByRole('list', { name: 'Ton cycle' })
  expect(within(cycle).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    expect.stringContaining('Faite hier'),
    expect.stringContaining('Prochaine'),
  ])
  await userEvent.click(within(next).getByRole('button', { name: 'Commencer' }))
  await vi.waitFor(() => expect(location.hash).toBe('#/programme/seance'))
  expect(await currentWorkout()).toMatchObject({ templateId: 'b', status: 'en-cours' })
})

test('toucher une autre séance du cycle permet de la commencer à la place', async () => {
  await db.programSessions.bulkAdd([A, B])
  open()
  await userEvent.click(await screen.findByRole('button', { name: /Dos \/ Biceps/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Commencer cette séance' }))
  await vi.waitFor(() => expect(location.hash).toBe('#/programme/seance'))
  expect(await currentWorkout()).toMatchObject({ templateId: 'b' })
})

test('séance en cours : « Reprendre la séance », plus de « Commencer »', async () => {
  await db.programSessions.bulkAdd([A, B])
  await startWorkout(A, new Date(2026, 11, 10, 11))
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Reprendre la séance' }))
  expect(location.hash).toBe('#/programme/seance')
  expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
})

test('objectif de la semaine réglé à 4 → « 2 / 4 »', async () => {
  await db.programSessions.bulkAdd([A, B])
  await db.workouts.bulkAdd([w(7, 'terminee'), w(8, 'terminee'), w(9, 'incomplete')])
  open()
  const week = (await screen.findByRole('heading', { name: 'Cette semaine' })).closest('section')!
  expect(await within(week).findByText('2 / 3')).toBeInTheDocument()
  expect(within(week).getByText('Encore 1 séance pour le bonus de la semaine (+100 XP)')).toBeInTheDocument()
  await userEvent.click(within(week).getByRole('button', { name: "Augmenter l'objectif" }))
  expect(await within(week).findByText('2 / 4')).toBeInTheDocument()
  expect(await db.programSettings.get('weeklyGoal')).toEqual({ key: 'weeklyGoal', value: 4 })
  expect(within(week).getByText('Objectif : 4 séances par semaine')).toBeInTheDocument()
})

test('« Modifier le programme » mène à la modification', async () => {
  await db.programSessions.bulkAdd([A])
  open()
  expect(await screen.findByRole('link', { name: 'Modifier le programme' })).toHaveAttribute('href', '#/programme/mon-programme/modifier')
})

describe('bonus de la semaine', () => {
  test('objectif baissé après coup : le bonus viendra avec la prochaine séance', async () => {
    await db.programSessions.bulkAdd([A, B])
    // Trois séances faites avec un objectif de 4 : pas de bonus ; l'objectif est maintenant de 3.
    await db.workouts.bulkAdd([w(7, 'terminee', undefined, 4), w(8, 'terminee', undefined, 4), w(9, 'terminee', undefined, 4)])
    open()
    const week = (await screen.findByRole('heading', { name: 'Cette semaine' })).closest('section')!
    expect(await within(week).findByText('3 / 3')).toBeInTheDocument()
    expect(within(week).getByText('Le bonus de la semaine (+100 XP) viendra avec ta prochaine séance complète (une par jour)')).toBeInTheDocument()
    expect(within(week).queryByText(/atteint/)).toBeNull()
  })

  test('bonus déjà gagné puis objectif augmenté : le bonus reste affiché comme gagné', async () => {
    await db.programSessions.bulkAdd([A, B])
    await db.workouts.bulkAdd([w(7, 'terminee'), w(8, 'terminee'), w(9, 'terminee')])
    await db.programSettings.put({ key: 'weeklyGoal', value: 4 })
    open()
    const week = (await screen.findByRole('heading', { name: 'Cette semaine' })).closest('section')!
    expect(await within(week).findByText('3 / 4')).toBeInTheDocument()
    expect(within(week).getByText('Bonus de la semaine gagné (+100 XP)')).toBeInTheDocument()
    expect(within(week).queryByText(/Encore/)).toBeNull()
  })
})
