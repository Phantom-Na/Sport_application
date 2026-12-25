import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { run } from './testRuns'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/\u00a0/g, ' ')
const open = async () => {
  location.hash = '#/programme/course'
  render(<Routed />)
  return screen.findByRole('region', { name: 'Ta semaine' })
}
const rows = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').map(plain)

test('vide : la semaine à zéro, des tirets aux records, aucune course', async () => {
  const week = await open()
  expect(screen.getByRole('heading', { level: 1, name: 'Course à pied' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  expect(plain(week)).toContain('0 km sur 10 cette semaine')
  expect(plain(week)).toContain('Encore 10 km pour le bonus de la semaine (+100 XP)')
  expect(screen.getByRole('link', { name: '+ Noter une course' })).toHaveAttribute('href', '#/programme/course/noter')
  const rank = screen.getByRole('link', { name: /^Échelon/ })
  expect(rank).toHaveAttribute('href', '#/programme/echelon?sport=course')
  expect(plain(rank)).toContain('Escargot · 1 sur 12 · 0 XP')
  expect(rows('Tes records')).toEqual(['5 km—', '10 km—', 'Plus longue—'])
  expect(screen.getByText('Aucune course pour l’instant.')).toBeInTheDocument()
  expect(screen.queryByRole('img', { name: /Kilomètres par semaine/ })).toBeNull()
})

test('l’objectif se règle et se garde', async () => {
  await db.programSettings.put({ key: 'weeklyRunKm', value: 20 })
  const week = await open()
  await userEvent.click(screen.getByRole('button', { name: 'Augmenter l’objectif' }))
  await waitFor(() => expect(plain(week)).toContain('Objectif : 25 km par semaine'))
  expect(await db.programSettings.get('weeklyRunKm')).toEqual({ key: 'weeklyRunKm', value: 25 })
  await userEvent.click(screen.getByRole('button', { name: 'Baisser l’objectif' }))
  await waitFor(() => expect(plain(week)).toContain('Objectif : 20 km par semaine'))
})

test('semaine, graphique lu à voix haute, records et liste, la plus récente d’abord', async () => {
  await db.programSettings.put({ key: 'weeklyRunKm', value: 15 })
  await db.runs.bulkAdd([run(24, 8, 2592, { id: 'last', feeling: 'normal' }), run(22, 5.2, 1750), run(13, 10, 3400), run(23, 0.8, 300)])
  const week = await open()
  expect(plain(week)).toContain('14 km sur 15 cette semaine')
  const label = screen.getByRole('img', { name: /Kilomètres par semaine/ }).getAttribute('aria-label')!
  expect(label).toBe(
    'Kilomètres par semaine. Semaine du 2 nov. : 0 km ; du 9 nov. : 0 km ; du 16 nov. : 0 km ; du 23 nov. : 0 km ; du 30 nov. : 0 km ; du 7 déc. : 10 km ; du 14 déc. : 0 km ; cette semaine : 14 km. Objectif : 15 km.',
  )
  expect(rows('Tes records')).toEqual(['5 km27:00', '10 km56:40', 'Plus longue10 km'])
  expect(rows('Tes courses')).toEqual(['Aujourd’huinormal8 km43:12 · 5:24 /km', 'Hier0,8 km5:00 · 6:15 /km', 'Mardi 22 déc.5,2 km29:10 · 5:37 /km', 'Dimanche 13 déc.10 km56:40 · 5:40 /km'])
  expect(within(screen.getByRole('list', { name: 'Tes courses' })).getAllByRole('link')[0]).toHaveAttribute('href', '#/programme/course/fin?id=last&retour=%2Fprogramme%2Fcourse')
})

test('appli gardée ouverte jusqu’à la semaine suivante : la semaine repart de zéro', async () => {
  await db.runs.add(run(27, 8, 2592))
  vi.setSystemTime(new Date(2026, 11, 27, 20))
  const week = await open()
  expect(plain(week)).toContain('8 km sur 10 cette semaine')
  vi.setSystemTime(new Date(2026, 11, 28, 8))
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(plain(week)).toContain('0 km sur 10 cette semaine')
  expect(rows('Tes courses')[0]).toContain('Hier')
})

test('10 courses, puis toutes', async () => {
  await db.runs.bulkAdd(Array.from({ length: 12 }, (_, i) => run(i + 1, 5, 1700)))
  await open()
  expect(rows('Tes courses')).toHaveLength(10)
  await userEvent.click(screen.getByRole('button', { name: 'Voir toutes les courses (12)' }))
  expect(rows('Tes courses')).toHaveLength(12)
  expect(screen.queryByRole('button', { name: /Voir toutes/ })).toBeNull()
})
