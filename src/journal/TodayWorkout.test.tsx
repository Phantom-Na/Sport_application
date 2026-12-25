import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { ProgramSession } from '../db/types'
import { resetDb } from '../test/resetDb'
import { kg, w } from '../workout/testWorkouts'
import { currentWorkout } from '../workout/workoutRepo'
import { TodayPage } from './TodayPage'

const ex = (id: string) => ({ exerciseId: id, name: id, sets: 3, mode: 'poids' as const })
const A: ProgramSession = { id: 'a', name: 'Pecs / Triceps', order: 0, exercises: [ex('bench'), ex('dips')] }
const B: ProgramSession = { id: 'b', name: 'Dos / Biceps', order: 1, exercises: [ex('row')] }

beforeEach(async () => {
  await resetDb()
  await db.programSessions.bulkAdd([A, B])
  location.hash = '#/aujourdhui'
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 19), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

test('séance à faire : exercices et séries, « Commencer » la lance', async () => {
  render(<TodayPage />)
  const tile = (await screen.findByRole('heading', { name: 'Pecs / Triceps' })).closest('section')!
  expect(within(tile).getByText('2 exercices · 6 séries')).toBeInTheDocument()
  await userEvent.dblClick(within(tile).getByRole('button', { name: 'Commencer' }))
  await vi.waitFor(() => expect(location.hash).toBe('#/programme/seance'))
  expect(await currentWorkout()).toMatchObject({ templateId: 'a' })
  expect(await db.workouts.count()).toBe(1)
})

test('séance en cours : « Reprendre la séance »', async () => {
  await db.workouts.add(w(9, 'en-cours'))
  render(<TodayPage />)
  await userEvent.click(await screen.findByRole('button', { name: 'Reprendre la séance' }))
  expect(location.hash).toBe('#/programme/seance')
  expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
})

test('séance finie : heure, séries, records et XP ; elle rouvre son résumé avec un retour vers ce jour', async () => {
  await db.workouts.bulkAdd([w(8, 'terminee', [['bench', [kg(60, 10)]]]), { ...w(10, 'terminee', [['bench', [kg(62.5, 10), kg(62.5, 9)]]]), name: 'Pecs / Triceps' }])
  render(<TodayPage />)
  const link = await screen.findByRole('link', { name: /Pecs \/ Triceps/ })
  expect(link).toHaveTextContent(/2.séries · 1.record/)
  expect(link).toHaveTextContent(/\+110.XP/)
  expect(link.closest('li')).toHaveTextContent(/^17:00/)
  expect(link).toHaveAttribute('href', expect.stringMatching(/^#\/programme\/seance\?fin=w\d+&retour=%2Faujourdhui$/))
  expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
})

test('un autre jour : la séance faite, incomplète et sans XP, avec un retour vers cette date', async () => {
  await db.workouts.add(w(8, 'incomplete'))
  location.hash = '#/aujourdhui?d=2026-12-08'
  render(<TodayPage />)
  const link = await screen.findByRole('link', { name: /Séance/ })
  expect(link).toHaveTextContent(/1.série · incomplète/)
  expect(link).not.toHaveTextContent(/XP/)
  expect(link.getAttribute('href')).toContain('&retour=%2Faujourdhui%3Fd%3D2026-12-08')
  expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
})

test('objectif de la semaine atteint : une ligne vers Mon programme, pas de séance à faire', async () => {
  await db.workouts.bulkAdd([w(7, 'terminee'), w(8, 'terminee'), w(9, 'terminee')])
  render(<TodayPage />)
  expect(await screen.findByRole('link', { name: /Objectif de la semaine atteint/ })).toHaveAttribute('href', '#/programme/mon-programme')
  expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
})
